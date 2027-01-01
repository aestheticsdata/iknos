import { FLEET_BUCKETS, FLEET_QUARTERS } from "@contracts/itinera";
import { BadRequestException } from "@nestjs/common";
import { averageByHour, histogramOf, quarterStart, requireTimeZone } from "./traffic-rules";

import type { FleetAppTraffic, LatencyPercentiles } from "@contracts/itinera";
import type { AppAddress, Coverage, FleetCell, FleetQueryInput, FleetWindow } from "./interfaces/itinera-types";

const MINUTE_MS = 60_000;

export const FLEET_SPAN_MS = 24 * 60 * MINUTE_MS;

export const FLEET_BUCKET_MS = FLEET_SPAN_MS / FLEET_BUCKETS;

/** Itinera has 27 apps. The bound keeps one call from becoming a hundred reads of the log table. */
export const MAX_FLEET_APPS = 100;

/** `host/path`: a domain, then a path without a query. */
const ADDRESS = /^([^/\s?#]+)(\/[^\s?#]*)$/;

/** `arca.1991computer.com/api` → its host and `/api`. `host/` is the whole site, said on purpose. */
function toAddress(raw: string): AppAddress {
  const [, host, path] = ADDRESS.exec(raw) ?? [];
  if (host === undefined || path === undefined) {
    throw new BadRequestException(`'apps' must list host/path, such as arca.1991computer.com/api: got '${raw}'`);
  }
  return { host, path: path.replace(/\/+$/, "") };
}

export function toFleetQuery(input: FleetQueryInput) {
  const apps = (input.apps ?? "").split(",").filter((raw) => raw !== "");
  if (apps.length === 0) throw new BadRequestException("'apps' is required");
  if (apps.length > MAX_FLEET_APPS) throw new BadRequestException(`'apps' must list at most ${MAX_FLEET_APPS} apps`);
  return { apps: apps.map(toAddress), timeZone: requireTimeZone(input.timeZone) };
}

/** The 24 hours that end on the last whole minute: two calls in the same minute read the same period. */
export function fleetWindow(now: Date, timeZone: string): FleetWindow {
  const to = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS;
  return { from: new Date(to - FLEET_SPAN_MS), to: new Date(to), timeZone };
}

/** The paths probes ask for: left out, with everything under them (`/api/health/live`). */
export const healthPaths = (path: string): string[] => [...new Set(["/health", "/api/health", `${path}/health`])];

/** Nearest rank, as the p95 of `/operation`: always a duration that was measured. */
export function percentilesOf(cells: FleetCell[]): LatencyPercentiles | null {
  const byDuration = new Map<number, number>();
  for (const { durationMs, calls } of cells) {
    if (durationMs !== null) byDuration.set(durationMs, (byDuration.get(durationMs) ?? 0) + calls);
  }
  const durations = [...byDuration].sort(([a], [b]) => a - b);
  const timed = durations.reduce((sum, [, calls]) => sum + calls, 0);
  if (timed === 0) return null;

  const at = (percent: number): number => {
    let left = Math.ceil((timed * percent) / 100);
    for (const [duration, calls] of durations) {
      left -= calls;
      if (left <= 0) return duration;
    }
    return durations[durations.length - 1][0];
  };
  return { p10: at(10), p25: at(25), p50: at(50), p75: at(75), p90: at(90), p95: at(95) };
}

const sumCalls = (cells: FleetCell[]) => cells.reduce((sum, cell) => sum + cell.calls, 0);

/** One app's figures, out of the one read of its lines. */
export function toAppTraffic(window: FleetWindow, cells: FleetCell[], coverage: Coverage | null): FleetAppTraffic {
  const intervals = Array.from({ length: FLEET_BUCKETS }, (): FleetCell[] => []);
  const quarters = new Array<number>(FLEET_QUARTERS).fill(0);
  const clockQuarters = new Map<number, number>();
  for (const cell of cells) {
    intervals[cell.slot >> 1].push(cell);
    quarters[cell.slot] += cell.calls;
    clockQuarters.set(cell.quarter, (clockQuarters.get(cell.quarter) ?? 0) + cell.calls);
  }
  const calls = sumCalls(cells);

  return {
    dataFrom: coverage?.from.toISOString() ?? null,
    calls,
    callsPerMinute: calls / (FLEET_SPAN_MS / MINUTE_MS),
    latency: percentilesOf(cells),
    volume: intervals.map(sumCalls),
    quarters,
    band: intervals.map(percentilesOf),
    hists: intervals.map(histogramOf),
    byHour: averageByHour({ origin: quarterStart(window.from), calls: clockQuarters, coverage }, window.timeZone),
  };
}
