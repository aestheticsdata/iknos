import { DISK_FOR_MS, DISK_WARN_PCT, diskLevel, HOST_SAMPLE_FRESH_MS } from "../thresholds";
import { type HostUsageRow, observeHosts } from "./host-usage";

import type { Observation, Rule } from "../rule";

/**
 * The root filesystem filling up (IKN-10).
 *
 * **Host-wide, so it opens one alert under the host's own name** rather than nineteen identical
 * ones. `service` on the alert row is a scope, not a claim about who caused it. The name is the
 * one the badge shows — `IKNOS_HOST_LABEL`, else the hostname (IKN-65) — which is why this is a
 * factory: it was a `ks-b` constant, and said so on every machine.
 *
 * Reads `host_sample`, which is `statfs("/")` sampled every 30 s — and this is the table's first
 * reader in the codebase. The other disk number in the product, `StorageService.readDisk()`, is
 * `statfs(process.cwd())` behind a five-minute cache and private to its module; it answers a
 * different question about a different mount, and a rule re-reading a cached value five times a
 * cycle would be measuring the cache.
 *
 * The severity is chosen **per observation** — warning at 85 %, critical at 95 % — as the
 * memory's is.
 */
export const diskSpace = (host: string): Rule => ({
  key: "disk_space",
  severity: "warning",
  title: "Disk filling up",
  expr: `disk_used / disk_total > ${DISK_WARN_PCT}%`,
  forMs: DISK_FOR_MS,
  threshold: DISK_WARN_PCT,
  unit: "percent",

  async evaluate(ctx): Promise<Observation[]> {
    // The newest sample of every host inside the window (IKN-122): each machine's disk is its own
    // alert, scoped to its own name.
    const rows = await ctx.prisma.$queryRaw<HostUsageRow[]>`
      SELECT s.host AS host, s.disk_used_bytes AS used, s.disk_total_bytes AS total
        FROM host_sample s
        JOIN (SELECT host, MAX(ts) AS ts FROM host_sample WHERE ts >= ${new Date(ctx.now - HOST_SAMPLE_FRESH_MS)} GROUP BY host) latest
          ON latest.host = s.host AND latest.ts = s.ts`;

    return observeHosts({ host, rows, levelOf: diskLevel });
  },
});
