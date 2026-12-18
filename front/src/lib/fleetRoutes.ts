import { ROUTE_SORT } from "@lib/interfaces/fleetRoutesTypes";

import type { FleetRouteKey, FleetRouteRow, FleetRouteView, RouteSort } from "@lib/interfaces/fleetRoutesTypes";

const SORT_VALUE: Record<RouteSort, (row: FleetRouteRow) => number> = {
  [ROUTE_SORT.p95]: (row) => row.p95 ?? -1,
  [ROUTE_SORT.p99]: (row) => row.p99 ?? -1,
  [ROUTE_SORT.errors]: (row) => row.errorRate ?? -1,
  [ROUTE_SORT.volume]: (row) => row.requests,
};

/** The table's rows (IKN-135): filtered by service and method, worst first by the toggle. */
export const viewRows = (rows: FleetRouteRow[], view: FleetRouteView): FleetRouteRow[] =>
  rows
    .filter(
      (row) =>
        (view.service === null || row.service === view.service) && (view.method === null || row.method === view.method),
    )
    .sort((a, b) => SORT_VALUE[view.sort](b) - SORT_VALUE[view.sort](a) || b.requests - a.requests);

export const sameFleetRoute = (a: FleetRouteKey | null, b: FleetRouteKey | null): boolean =>
  a !== null && b !== null && a.service === b.service && a.method === b.method && a.route === b.route;

/** `service METHOD /route` — services and methods carry no space, the route may. */
export const fleetRouteParam = (key: FleetRouteKey): string => `${key.service} ${key.method} ${key.route}`;

export const parseFleetRouteParam = (value: string | null): FleetRouteKey | null => {
  const [service, method, ...route] = (value ?? "").split(" ");
  if (!service || !method || route.length === 0 || route.join(" ") === "") return null;
  return { service, method, route: route.join(" ") };
};
