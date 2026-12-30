import { logger } from "@common/logger";
import { PrismaService } from "@db/prisma.service";
import { Prisma } from "@generated/prisma/client";
import { HEALTH_WINDOW_MS } from "@logs/service-rail";
import { isExecutionTimeout } from "@metrics/metric-samples";
import { PROCESS_START, REQUESTS_TOTAL } from "@metrics/signal-series";
import { SIGNALS_MAX_EXECUTION_MS, SIGNALS_TOO_SLOW, SignalsService } from "@metrics/signals.service";
import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { isSite } from "@traffic/sites";
import {
  figuresFromAccessLog,
  figuresFromSignals,
  healthOf,
  isLogRead,
  NO_FIGURES,
  pointsFromAccessLog,
  pointsFromSignals,
  seriesGrid,
  TRAFFIC_WINDOW_MS,
} from "./castellum-rules";

import type { ServiceSeries, ServiceState, ServiceStates, TrafficFigures } from "@contracts/castellum";
import type {
  AccessCounts,
  AccessSeries,
  LastProbe,
  ReadFile,
  RegistryRow,
  SeriesGrid,
} from "./interfaces/castellum-types";

type ProbeRow = { service: string; ts: Date; ok: boolean | number };
type ScrapeRow = { service: string; ts: Date };
type AccessRow = {
  service: string;
  requests: bigint | number;
  errors5xx: bigint | number | string;
  p95Ms: number | null;
};

type IntervalRow = Omit<AccessRow, "service"> & { bucket: bigint | number };

const DAY_MS = 86_400_000;

const NO_REQUEST: AccessCounts = { requests: 0, errors5xx: 0, p95Ms: null };

/**
 * The state of the whole registry, from what the collectors already store (IKN-154).
 *
 * The figures come from the app's own `http_requests_total` when it publishes one, computed by
 * `SignalsService` so they are those of the service view. A site without it is counted from its
 * nginx access lines. The two are never mixed within a service. The rest has no figures.
 */
@Injectable()
export class CastellumService {
  private running: Promise<ServiceStates> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly signals: SignalsService,
  ) {}

  /** Callers who arrive during a read share its answer: a slow read must never have another one on top of it. */
  services(): Promise<ServiceStates> {
    this.running ??= this.read(new Date()).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /**
   * One service over the last days, from the source its current figures come from (IKN-158). `null` for a name the
   * registry does not have or has paused. A service nobody counts has a series without points.
   */
  async series(name: string, days: number): Promise<ServiceSeries | null> {
    const row = await this.prisma.service.findFirst({
      where: { name, enabled: true },
      select: { logGlob: true, hosts: true },
    });
    if (!row) return null;
    const to = new Date();
    const from = new Date(to.getTime() - days * DAY_MS);
    const period = { service: name, from: from.toISOString(), to: to.toISOString() };
    if ((await this.publishers([name])).has(name)) {
      const signals = await this.signals.signals(name, from, to, to);
      return { ...period, bucketMs: signals.bucketMs, points: pointsFromSignals(signals) };
    }
    const grid = seriesGrid(from, to);
    const points = isSite(row) ? pointsFromAccessLog(grid, await this.accessSeries(name, grid, to)) : [];
    return { ...period, bucketMs: grid.bucketMs, points };
  }

  private async read(now: Date): Promise<ServiceStates> {
    const rows = await this.prisma.service.findMany({
      orderBy: { name: "asc" },
      select: { name: true, enabled: true, host: true, logGlob: true, hosts: true },
    });
    const names = rows.filter((row) => row.enabled).map((row) => row.name);
    const since = new Date(now.getTime() - TRAFFIC_WINDOW_MS);
    const dayAgo = new Date(now.getTime() - HEALTH_WINDOW_MS);

    const [probes, scrapes, publishers, access, files] = await Promise.all([
      this.lastProbes(names, dayAgo),
      this.lastScrapes(names, dayAgo),
      this.publishers(names),
      this.accessCounts(names, since, now),
      this.prisma.ingestOffset.findMany({ select: { host: true, filePath: true, updatedAt: true } }),
    ]);

    const services: ServiceState[] = [];
    // One after the other, like `FleetRoutesController`: the metric scans must not fill the pool.
    for (const row of rows) {
      services.push({
        name: row.name,
        ...healthOf({ probe: probes.get(row.name) ?? null, scrapedAt: scrapes.get(row.name) ?? null }, now),
        ...(publishers.has(row.name)
          ? await this.countedByApp(row.name, since, now)
          : countedByNginx(row, access.get(row.name), files, since)),
      });
    }
    return { at: now.toISOString(), services };
  }

  /** A scan MySQL cut short took no reading: no figures for this service, and the others keep theirs. */
  private async countedByApp(service: string, from: Date, to: Date): Promise<TrafficFigures> {
    try {
      return figuresFromSignals(await this.signals.signals(service, from, to, to));
    } catch (err) {
      if (!(err instanceof ServiceUnavailableException)) throw err;
      logger.warn({ err, service }, "signals unavailable for Castellum");
      return NO_FIGURES;
    }
  }

  private async lastProbes(names: string[], since: Date): Promise<Map<string, LastProbe>> {
    if (names.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<ProbeRow[]>`
      SELECT h.service, h.ts, h.ok
        FROM (SELECT service, MAX(ts) AS ts
                FROM health_check
               WHERE service IN (${Prisma.join(names)}) AND ts >= ${since}
               GROUP BY service) last
        JOIN health_check h ON h.service = last.service AND h.ts = last.ts AND h.ts >= ${since}`;
    return new Map(rows.map((row) => [row.service, { at: row.ts, ok: Boolean(row.ok) }]));
  }

  /** Every Prometheus client publishes its process's start at each scrape: its last row is the last scrape that worked. */
  private async lastScrapes(names: string[], since: Date): Promise<Map<string, Date>> {
    if (names.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<ScrapeRow[]>`
      SELECT service, MAX(ts) AS ts
        FROM metric_sample
       WHERE service IN (${Prisma.join(names)}) AND name = ${PROCESS_START} AND ts >= ${since}
       GROUP BY service`;
    return new Map(rows.map((row) => [row.service, row.ts]));
  }

  /**
   * The services that count their own requests, now or earlier in the samples kept. No time bound, on
   * purpose: MySQL then jumps from one service to the next in the index, where a bound on `ts`, which
   * comes after `labels_hash`, made it read every counter of the day (1.1 s against 3 ms on 1.8 M rows).
   */
  private async publishers(names: string[]): Promise<Set<string>> {
    if (names.length === 0) return new Set();
    const rows = await this.prisma.$queryRaw<{ service: string }[]>`
      SELECT DISTINCT service
        FROM metric_sample
       WHERE service IN (${Prisma.join(names)}) AND name = ${REQUESTS_TOTAL}`;
    return new Set(rows.map((row) => row.service));
  }

  /** Requests, 5xx and nearest-rank p95, over the lines `/api/sli` counts, for every site at once. */
  private async accessCounts(names: string[], from: Date, to: Date): Promise<Map<string, AccessCounts>> {
    if (names.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<AccessRow[]>`
      SELECT service,
             COUNT(*) AS requests,
             SUM(status_code >= 500) AS errors5xx,
             MIN(CASE WHEN place >= timed * 0.95 THEN duration_ms END) AS p95Ms
        FROM (SELECT service, status_code, duration_ms,
                     COUNT(duration_ms) OVER (PARTITION BY service) AS timed,
                     ROW_NUMBER() OVER (PARTITION BY service ORDER BY duration_ms IS NULL, duration_ms) AS place
                FROM log_entry
               WHERE service IN (${Prisma.join(names)})
                 AND logger = 'nginx.access'
                 AND status_code IS NOT NULL
                 AND ts >= ${from} AND ts < ${to}) ranked
       GROUP BY service`;
    return new Map(rows.map((row) => [row.service, countsOf(row)]));
  }

  /** The same count as `accessCounts`, for one site and by interval, and when its collector was at work. */
  private async accessSeries(service: string, { from, bucketMs }: SeriesGrid, to: Date): Promise<AccessSeries> {
    const limit = Prisma.raw(`/*+ MAX_EXECUTION_TIME(${SIGNALS_MAX_EXECUTION_MS}) */`);
    const bucket = Prisma.sql`FLOOR(TIMESTAMPDIFF(MICROSECOND, ${from}, ts) / ${bucketMs * 1000})`;
    try {
      const [rows, probed] = await Promise.all([
        this.prisma.$queryRaw<IntervalRow[]>`
          SELECT ${limit} bucket,
                 COUNT(*) AS requests,
                 SUM(status_code >= 500) AS errors5xx,
                 MIN(CASE WHEN place >= timed * 0.95 THEN duration_ms END) AS p95Ms
            FROM (SELECT bucket, status_code, duration_ms,
                         COUNT(duration_ms) OVER (PARTITION BY bucket) AS timed,
                         ROW_NUMBER() OVER (PARTITION BY bucket ORDER BY duration_ms IS NULL, duration_ms) AS place
                    FROM (SELECT ${bucket} AS bucket, status_code, duration_ms
                            FROM log_entry
                           WHERE service = ${service}
                             AND logger = 'nginx.access'
                             AND status_code IS NOT NULL
                             AND ts >= ${from} AND ts < ${to}) lines_of) ranked
           GROUP BY bucket`,
        this.prisma.$queryRaw<{ bucket: bigint | number }[]>`
          SELECT ${limit} DISTINCT ${bucket} AS bucket
            FROM health_check
           WHERE service = ${service} AND ts >= ${from} AND ts < ${to}`,
      ]);
      return {
        counts: new Map(rows.map((row) => [Number(row.bucket), countsOf(row)])),
        watched: new Set(probed.map((row) => Number(row.bucket))),
      };
    } catch (err) {
      // As for the metric scans: a read cut short is a 503, never a flat line.
      if (isExecutionTimeout(err)) throw new ServiceUnavailableException(SIGNALS_TOO_SLOW);
      throw err;
    }
  }
}

const countsOf = ({ requests, errors5xx, p95Ms }: Omit<AccessRow, "service">): AccessCounts => ({
  requests: Number(requests),
  errors5xx: Number(errors5xx),
  p95Ms: p95Ms === null ? null : Number(p95Ms),
});

/** A site only, and never a paused one: nobody reads its log. */
function countedByNginx(
  row: RegistryRow,
  counts: AccessCounts | undefined,
  files: ReadFile[],
  since: Date,
): TrafficFigures {
  if (!row.enabled || !isSite(row)) return NO_FIGURES;
  if (counts) return figuresFromAccessLog(counts);
  return isLogRead(row, files, since) ? figuresFromAccessLog(NO_REQUEST) : NO_FIGURES;
}
