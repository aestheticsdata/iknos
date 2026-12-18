import type { FleetRouteKpis, FleetRouteRow, RouteRow } from "@contracts/route-metrics";
import type { ServiceRoutes, TimeWindow } from "./interfaces/fleet-routes-types";

/**
 * The cross-service route table and its KPIs (IKN-135), from each service's own route list. Pure:
 * the controller fans out, this merges.
 */
export function fleetRows(lists: ServiceRoutes[]): FleetRouteRow[] {
  return lists
    .flatMap((list) => list.routes.map((row: RouteRow) => ({ ...row, service: list.service })))
    .sort((a, b) => (b.p95 ?? -1) - (a.p95 ?? -1) || b.requests - a.requests);
}

export function fleetKpis(rows: FleetRouteRow[], window: TimeWindow): FleetRouteKpis {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const errors = rows.reduce((sum, row) => sum + Math.round(((row.errorRate ?? 0) / 100) * row.requests), 0);
  const timed = rows.filter((row) => row.p95 !== null && row.requests > 0);
  const timedRequests = timed.reduce((sum, row) => sum + row.requests, 0);
  const seconds = (+window.to - +window.from) / 1000;
  const slowest = timed.reduce<FleetRouteRow | null>(
    (worst, row) => (worst === null || (row.p95 ?? 0) > (worst.p95 ?? 0) ? row : worst),
    null,
  );

  return {
    requests,
    ratePerSec: seconds > 0 ? requests / seconds : null,
    errorRate: requests > 0 ? (errors / requests) * 100 : null,
    errors,
    p95WeightedMs:
      timedRequests > 0 ? timed.reduce((sum, row) => sum + (row.p95 ?? 0) * row.requests, 0) / timedRequests : null,
    slowest:
      slowest === null
        ? null
        : { service: slowest.service, method: slowest.method, route: slowest.route, p95: slowest.p95 ?? 0 },
  };
}
