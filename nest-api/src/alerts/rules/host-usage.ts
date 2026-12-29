import { HOST_LEVEL, type HostLevel } from "@contracts/host";

import type { Observation } from "../rule";

/** One host's newest sample: how much of something is used, out of how much. */
export type HostUsageRow = { host: string; used: bigint | null; total: bigint | null };

type HostUsage = { host: string; rows: HostUsageRow[]; levelOf: (pct: number) => HostLevel };

/**
 * One observation per host, each under its own name (IKN-122): shared by the disk and memory rules.
 *
 * No sample at all from this API's own host means its sampler is not running, which is not a
 * reading: an observation with no value.
 */
export function observeHosts({ host, rows, levelOf }: HostUsage): Observation[] {
  const own = rows.some((row) => row.host === host) ? [] : [{ service: host, value: null, breached: false }];

  return [...own, ...rows.map((row) => observe(row, levelOf))];
}

/** One host's newest sample against the two lines. */
function observe(row: HostUsageRow, levelOf: (pct: number) => HostLevel): Observation {
  // A null or zero total is a reading the system refused — never 0 %.
  if (row.used === null || row.total === null || Number(row.total) === 0) {
    return { service: row.host, value: null, breached: false };
  }

  const pct = (Number(row.used) / Number(row.total)) * 100;
  const level = levelOf(pct);

  return {
    service: row.host,
    value: Number(pct.toFixed(1)),
    breached: level !== HOST_LEVEL.ok,
    severity: level === HOST_LEVEL.critical ? "critical" : "warning",
  };
}
