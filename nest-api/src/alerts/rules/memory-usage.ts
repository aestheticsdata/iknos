import { HOST_SAMPLE_FRESH_MS, MEMORY_FOR_MS, MEMORY_WARN_PCT, memoryLevel } from "../thresholds";
import { type HostUsageRow, observeHosts } from "./host-usage";

import type { Observation, Rule } from "../rule";

/**
 * A machine running short of memory (IKN-155), one alert per host, as the disk's.
 *
 * "Used" is the total minus what the kernel says is **available** (`MemAvailable`, which is what
 * `os.freemem()` returns on Linux with our Node): the file cache is given back on demand, so it does
 * not count. Counting it would fire on every healthy machine. See `docs/memory-alert.md`.
 */
export const memoryUsage = (host: string): Rule => ({
  key: "memory_usage",
  severity: "warning",
  title: "Memory running short",
  expr: `mem_used / mem_total > ${MEMORY_WARN_PCT}%`,
  forMs: MEMORY_FOR_MS,
  threshold: MEMORY_WARN_PCT,
  unit: "percent",

  async evaluate(ctx): Promise<Observation[]> {
    const rows = await ctx.prisma.$queryRaw<HostUsageRow[]>`
      SELECT s.host AS host, s.mem_used_bytes AS used, s.mem_total_bytes AS total
        FROM host_sample s
        JOIN (SELECT host, MAX(ts) AS ts FROM host_sample WHERE ts >= ${new Date(ctx.now - HOST_SAMPLE_FRESH_MS)} GROUP BY host) latest
          ON latest.host = s.host AND latest.ts = s.ts`;

    return observeHosts({ host, rows, levelOf: memoryLevel });
  },
});
