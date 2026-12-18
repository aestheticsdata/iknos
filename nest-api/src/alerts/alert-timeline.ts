import type { FiringPeriod, StateSegment, TimelineRow } from "@contracts/alert-screen";
import type { AlertChange, TimelineBounds } from "./interfaces/alert-screen-types";

/**
 * Firing periods and state segments out of `alert_state_change` (IKN-134). Pure: the service reads
 * the rows, these turn them into what the screen draws.
 */

const FIRING = "firing";

/**
 * Every stretch an alert spent firing inside the window. Changes must be in `ts` order. An alert
 * whose first change in the window leaves `firing` was already firing at the window's start.
 */
export function firingPeriods(changes: AlertChange[], bounds: TimelineBounds): FiringPeriod[] {
  const periods: FiringPeriod[] = [];
  const open = new Map<number, FiringPeriod>();
  const seen = new Set<number>();

  for (const change of changes) {
    if (!seen.has(change.alertId)) {
      seen.add(change.alertId);
      if (change.fromState === FIRING && change.toState !== FIRING) {
        periods.push({ ...identity(change), from: bounds.from.toISOString(), to: change.ts.toISOString() });
        continue;
      }
    }
    const current = open.get(change.alertId);
    if (change.toState === FIRING && current === undefined) {
      const period = { ...identity(change), from: change.ts.toISOString(), to: null };
      open.set(change.alertId, period);
      periods.push(period);
    } else if (change.toState !== FIRING && current !== undefined) {
      current.to = change.ts.toISOString();
      open.delete(change.alertId);
    }
  }
  return periods;
}

const identity = (change: AlertChange) => ({
  alertId: change.alertId,
  severity: change.severity,
  title: change.title,
});

/** Periods grouped per service, the busiest service first. */
export function timelineRows(periods: FiringPeriod[], serviceOf: ReadonlyMap<number, string>): TimelineRow[] {
  const rows = new Map<string, FiringPeriod[]>();
  for (const period of periods) {
    const service = serviceOf.get(period.alertId) ?? "";
    rows.set(service, [...(rows.get(service) ?? []), period]);
  }
  return [...rows.entries()]
    .map(([service, list]) => ({ service, periods: list }))
    .sort((a, b) => b.periods.length - a.periods.length || a.service.localeCompare(b.service));
}

/**
 * One alert's states across the window, as contiguous segments: `ok` before its first state and
 * after it resolves. `initial` is its state at the window's start (`ok` when it did not exist yet).
 */
export function stateSegments(
  changes: AlertChange[],
  bounds: TimelineBounds,
  initial: StateSegment["state"],
): StateSegment[] {
  const segments: StateSegment[] = [];
  let state = initial;
  let since = bounds.from;
  for (const change of changes) {
    if (change.ts > since) segments.push({ from: since.toISOString(), to: change.ts.toISOString(), state });
    state = change.toState === "resolved" ? "ok" : (change.toState as StateSegment["state"]);
    since = change.ts;
  }
  if (bounds.to > since) segments.push({ from: since.toISOString(), to: bounds.to.toISOString(), state });
  return segments;
}
