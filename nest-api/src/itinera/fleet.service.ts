import { PrismaService } from "@db/prisma.service";
import { Prisma } from "@generated/prisma/client";
import { Injectable } from "@nestjs/common";
import { likeSubtree } from "@src/sli/sli-rules";
import { FLEET_BUCKET_MS, fleetWindow, healthPaths, toAppTraffic } from "./fleet-rules";
import { LATENCY_BIN } from "./latency-bin";
import { QUARTER_MS, quarterStart, trafficCoverage } from "./traffic-rules";

import type { FleetTraffic } from "@contracts/itinera";
import type { FleetCell, FleetSite, FleetWindow, LocatedApp } from "./interfaces/itinera-types";

type RawCell = {
  app: bigint | number;
  slot: bigint | number;
  quarter: bigint | number;
  durationMs: number | null;
  bin: bigint | number | null;
  calls: bigint | number;
};

/** Itinera gives up on a read after 5 s; MySQL ends the statement before that, so none outlives its caller. */
const FLEET_LIMIT = Prisma.raw("/*+ MAX_EXECUTION_TIME(4000) */");

const underPath = (path: string) => Prisma.sql`(route = ${path} OR route LIKE ${likeSubtree(path)})`;

/**
 * Twenty-four hours of every app in one answer (IKN-161).
 *
 * Two statements whatever the number of apps, each a `UNION ALL` with one branch per app: a branch is a
 * range on `(service, ts)`, one day of one site, and never the whole table. On a single pooled
 * connection, so a Fleet screen cannot hold the ones the collector writes through.
 */
@Injectable()
export class FleetService {
  constructor(private readonly prisma: PrismaService) {}

  async traffic(apps: LocatedApp[], timeZone: string): Promise<FleetTraffic> {
    const now = new Date();
    const window = fleetWindow(now, timeZone);
    const known = apps.filter((app): app is FleetSite => app.service !== null);
    const cells = await this.cellsOf(known, window);
    const firstLines = await this.firstLinesOf(known);

    return {
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      bucketMs: FLEET_BUCKET_MS,
      timeZone,
      apps: apps.map((app) => {
        if (app.service === null) return { ...app, traffic: null };
        const coverage = trafficCoverage(window, firstLines.get(app.service) ?? null, now);
        return { ...app, traffic: toAppTraffic(window, cells.get(known.indexOf(app as FleetSite)) ?? [], coverage) };
      }),
    };
  }

  /** Each app's lines, by its place in `sites`: two apps of one site stay apart. */
  private async cellsOf(sites: FleetSite[], window: FleetWindow): Promise<Map<number, FleetCell[]>> {
    const byApp = new Map<number, FleetCell[]>(sites.map((_, index) => [index, []]));
    if (sites.length === 0) return byApp;

    const rows = await this.prisma.$queryRaw<RawCell[]>`${Prisma.join(
      sites.map((site, index) => cellsQuery(site, window, index)),
      " UNION ALL ",
    )}`;
    for (const row of rows) {
      byApp.get(Number(row.app))?.push({
        slot: Number(row.slot),
        quarter: Number(row.quarter),
        durationMs: row.durationMs === null ? null : Number(row.durationMs),
        bin: row.bin === null ? null : Number(row.bin),
        calls: Number(row.calls),
      });
    }
    return byApp;
  }

  /**
   * Each site's oldest line still kept. One `MIN` per site, each the first entry of `(service, ts)`: a
   * `GROUP BY service` would read the whole index, partition after partition.
   */
  private async firstLinesOf(sites: FleetSite[]): Promise<Map<string, Date>> {
    const services = [...new Set(sites.map((site) => site.service))];
    if (services.length === 0) return new Map();

    const rows = await this.prisma.$queryRaw<{ service: string; ts: Date | null }[]>`${Prisma.join(
      services.map(
        (service) => Prisma.sql`SELECT ${service} AS service, MIN(ts) AS ts FROM log_entry WHERE service = ${service}`,
      ),
      " UNION ALL ",
    )}`;
    return new Map(rows.flatMap((row) => (row.ts === null ? [] : [[row.service, row.ts] as const])));
  }
}

function cellsQuery({ service, path }: FleetSite, window: FleetWindow, app: number): Prisma.Sql {
  // The hint is read on the first SELECT of a UNION only, and covers the whole statement.
  const limit = app === 0 ? FLEET_LIMIT : Prisma.empty;
  const inApi = path === "" ? Prisma.empty : Prisma.sql`AND ${underPath(path)}`;
  const notHealth = Prisma.join(healthPaths(path).map(underPath), " OR ");

  return Prisma.sql`(SELECT ${limit} ${app} AS app,
           CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${window.from}, ts) / ${QUARTER_MS / 1000}) AS SIGNED) AS slot,
           CAST(FLOOR(TIMESTAMPDIFF(SECOND, ${quarterStart(window.from)}, ts) / ${QUARTER_MS / 1000}) AS SIGNED) AS quarter,
           duration_ms AS durationMs,
           ${LATENCY_BIN} AS bin,
           COUNT(*) AS calls
      FROM log_entry
     WHERE service = ${service}
       AND logger = 'nginx.access'
       AND status_code IS NOT NULL
       AND route IS NOT NULL
       AND ts >= ${window.from} AND ts < ${window.to}
       ${inApi}
       AND NOT (${notHealth})
     GROUP BY slot, quarter, durationMs, bin)`;
}
