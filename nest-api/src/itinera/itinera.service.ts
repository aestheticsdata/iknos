import { LATENCY_BINS, LATENCY_MAX_MS } from "@contracts/itinera";
import { PrismaService } from "@db/prisma.service";
import { Prisma } from "@generated/prisma/client";
import { routeClause } from "@logs/route-template";
import { Injectable } from "@nestjs/common";
import { p95Offset } from "@src/sli/sli-rules";
import { errorRateOf, fillBuckets, logHref, openHref, SEEN_LEAD_MS, SEEN_WINDOW_MS, traceHref } from "./itinera-rules";
import { QUARTER_MS, quarterStart, toTraffic, trafficCoverage } from "./traffic-rules";

import type { OperationError, OperationStats, OperationTraffic, SeenAnswer } from "@contracts/itinera";
import type { AccessLineRow, OperationQuery, SeenQuery, TrafficQuery } from "./interfaces/itinera-types";

/** `COUNT` comes back as a BigInt and `SUM` as a Decimal string; both fit a number at these sizes. */
const toNumber = (value: bigint | number | string | null | undefined): number => (value == null ? 0 : Number(value));

type RawBucket = { bucket: bigint | number; requests: bigint | number; errors5xx: bigint | number | string | null };
type RawP95 = { bucket: bigint | number; p95Ms: number | null };

type RawCell = {
  bucket: bigint | number;
  quarter: bigint | number;
  status: number;
  bin: bigint | number | null;
  calls: bigint | number;
};

const MINUTE_MS = 60_000;

/** Itinera gives up on a read after 5 s; MySQL ends the statement before that, so none outlives its caller. */
const TRAFFIC_LIMIT = Prisma.raw("/*+ MAX_EXECUTION_TIME(4000) */");

/** The latency bin of a line (`LATENCY_BINS` in the contract), `NULL` for a line without a duration. */
const BIN = Prisma.sql`CAST(LEAST(${LATENCY_BINS - 1}, FLOOR(LN(GREATEST(duration_ms, 1)) * ${LATENCY_BINS} / LN(${LATENCY_MAX_MS}))) AS SIGNED)`;

/**
 * One operation of one site, read from its nginx access lines (IKN-124).
 *
 * `operation` runs four statements, all on `(route, ts)` through `routeClause`'s literal prefix: counts per interval,
 * p95 per interval (a window function ranks each interval's durations), p95 over the window, and the
 * last five 5xx. An hour of one route is small, so none of this needs a table of its own.
 */
@Injectable()
export class ItineraService {
  constructor(private readonly prisma: PrismaService) {}

  async operation(query: OperationQuery): Promise<OperationStats> {
    const where = linesOf(query);
    const bucketSeconds = query.bucketMs / 1000;

    const counts = await this.prisma.$queryRaw<RawBucket[]>`
      SELECT CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${query.from}, ts) / ${bucketSeconds}) AS SIGNED) AS bucket,
             COUNT(*) AS requests,
             CAST(SUM(status_code >= 500) AS SIGNED) AS errors5xx
        FROM log_entry
       WHERE ${where}
       GROUP BY bucket
       ORDER BY bucket`;

    const p95Rows = await this.prisma.$queryRaw<RawP95[]>`
      SELECT bucket, MIN(duration_ms) AS p95Ms
        FROM (
          SELECT CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${query.from}, ts) / ${bucketSeconds}) AS SIGNED) AS bucket,
                 duration_ms,
                 ROW_NUMBER() OVER (PARTITION BY FLOOR(TIMESTAMPDIFF(SECOND, ${query.from}, ts) / ${bucketSeconds}) ORDER BY duration_ms) AS position,
                 COUNT(*) OVER (PARTITION BY FLOOR(TIMESTAMPDIFF(SECOND, ${query.from}, ts) / ${bucketSeconds})) AS timed
            FROM log_entry
           WHERE ${where} AND duration_ms IS NOT NULL
        ) ranked
       WHERE position = CEIL(timed * 0.95)
       GROUP BY bucket`;

    const timed = toNumber(
      (
        await this.prisma.$queryRaw<{ timed: bigint }[]>`
          SELECT COUNT(*) AS timed FROM log_entry WHERE ${where} AND duration_ms IS NOT NULL`
      )[0]?.timed,
    );
    const offset = p95Offset(timed);
    const p95Ms =
      offset === null
        ? null
        : toNumber(
            (
              await this.prisma.$queryRaw<{ durationMs: number }[]>`
                SELECT duration_ms AS durationMs FROM log_entry
                 WHERE ${where} AND duration_ms IS NOT NULL
                 ORDER BY duration_ms LIMIT 1 OFFSET ${offset}`
            )[0]?.durationMs,
          );

    const errors = await this.lastErrors(query);

    const bucketCounts = counts.map((row) => ({
      bucket: toNumber(row.bucket),
      requests: toNumber(row.requests),
      errors5xx: toNumber(row.errors5xx),
    }));
    const p95s = new Map(
      p95Rows.filter((row) => row.p95Ms !== null).map((row) => [toNumber(row.bucket), toNumber(row.p95Ms)]),
    );
    const requests = bucketCounts.reduce((sum, row) => sum + row.requests, 0);
    const errors5xx = bucketCounts.reduce((sum, row) => sum + row.errors5xx, 0);
    const minutes = (query.to.getTime() - query.from.getTime()) / MINUTE_MS;

    return {
      service: query.service,
      method: query.method,
      route: query.route,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      bucketMs: query.bucketMs,
      requests,
      errors5xx,
      perMinute: requests / minutes,
      errorRate: errorRateOf(errors5xx, requests),
      p95Ms,
      buckets: fillBuckets(query, bucketCounts, p95s),
      errors,
      openHref: openHref(query.service, query.route),
    };
  }

  /**
   * One operation's traffic (IKN-160). One pass over its lines, grouped by interval, quarter of an
   * hour, status and latency bin: the histograms, the codes and the hours all come out of it. The
   * quarter is what lets the hours be read in any time zone, since every offset is a multiple of one.
   */
  async traffic(query: TrafficQuery): Promise<OperationTraffic> {
    const [cells, firstLine, errors] = await Promise.all([
      this.prisma.$queryRaw<RawCell[]>`
        SELECT ${TRAFFIC_LIMIT}
               CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${query.from}, ts) / ${query.bucketMs / 1000}) AS SIGNED) AS bucket,
               CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${quarterStart(query.from)}, ts) / ${QUARTER_MS / 1000}) AS SIGNED) AS quarter,
               status_code AS status,
               ${BIN} AS bin,
               COUNT(*) AS calls
          FROM log_entry
         WHERE ${linesOf(query)}
         GROUP BY bucket, quarter, status, bin`,
      this.firstLineOf(query.service),
      this.lastErrors(query),
    ]);

    return toTraffic({
      query,
      cells: cells.map((cell) => ({
        bucket: toNumber(cell.bucket),
        quarter: toNumber(cell.quarter),
        status: Number(cell.status),
        bin: cell.bin === null ? null : toNumber(cell.bin),
        calls: toNumber(cell.calls),
      })),
      coverage: trafficCoverage(query, firstLine, new Date()),
      errors,
    });
  }

  /** The site's oldest line still kept: the first entry of `(service, ts)`, not a scan. */
  private async firstLineOf(service: string): Promise<Date | null> {
    const [row] = await this.prisma.$queryRaw<{ ts: Date | null }[]>`
      SELECT MIN(ts) AS ts FROM log_entry WHERE service = ${service}`;
    return row?.ts ?? null;
  }

  private async lastErrors(query: OperationQuery): Promise<OperationError[]> {
    const rows = await this.prisma.$queryRaw<AccessLineRow[]>`
      SELECT ${TRAFFIC_LIMIT} id, ts, status_code AS status, route, duration_ms AS durationMs, message,
             trace_id AS traceId, client_ip AS clientIp
        FROM log_entry
       WHERE ${linesOf(query)} AND status_code >= 500
       ORDER BY ts DESC
       LIMIT 5`;
    return rows.map((row) => toError(query.service, row));
  }

  async seen(query: SeenQuery): Promise<SeenAnswer> {
    const from = new Date(query.after.getTime() - SEEN_LEAD_MS);
    const to = new Date(query.after.getTime() + SEEN_WINDOW_MS);

    const [row] = await this.prisma.$queryRaw<AccessLineRow[]>`
      SELECT id, ts, status_code AS status, route, duration_ms AS durationMs, message,
             trace_id AS traceId, client_ip AS clientIp
        FROM log_entry
       WHERE service = ${query.service}
         AND logger = 'nginx.access'
         AND http_method = ${query.method}
         AND route = ${query.path}
         AND status_code = ${query.status}
         AND ts >= ${from} AND ts < ${to}
       ORDER BY ts
       LIMIT 1`;

    if (row === undefined) return { line: null };

    return {
      line: {
        id: String(row.id),
        ts: row.ts.toISOString(),
        status: Number(row.status),
        durationMs: row.durationMs === null ? null : Number(row.durationMs),
        message: row.message,
        clientIp: row.clientIp,
        logHref: logHref(query.service, row),
      },
    };
  }
}

/** The access lines of one operation in its window. */
const linesOf = (query: OperationQuery) => Prisma.sql`service = ${query.service}
       AND logger = 'nginx.access'
       AND status_code IS NOT NULL
       AND http_method = ${query.method}
       AND ts >= ${query.from} AND ts < ${query.to}
       AND ${routeClause(query.route)}`;

function toError(service: string, row: AccessLineRow): OperationError {
  return {
    id: String(row.id),
    ts: row.ts.toISOString(),
    status: Number(row.status),
    path: row.route ?? "",
    durationMs: row.durationMs === null ? null : Number(row.durationMs),
    message: row.message,
    traceId: row.traceId,
    logHref: logHref(service, row),
    traceHref: traceHref(row.traceId),
  };
}
