import { describe, expect, it } from "vitest";
import { fleetRouteParam, parseFleetRouteParam, sameFleetRoute, viewRows } from "./fleetRoutes";
import { ROUTE_SORT } from "./interfaces/fleetRoutesTypes";

import type { FleetRouteRow } from "./interfaces/fleetRoutesTypes";

const row = (service: string, method: string, over: Partial<FleetRouteRow>): FleetRouteRow => ({
  service,
  method,
  route: "/x",
  requests: 0,
  rate: null,
  p50: null,
  p95: null,
  p99: null,
  errorRate: null,
  share: null,
  ...over,
});

const ROWS = [
  row("pfa", "GET", { route: "/a", p95: 100, requests: 10, errorRate: 5 }),
  row("pfa", "POST", { route: "/b", p95: 300, requests: 2, errorRate: 0 }),
  row("bkmk", "GET", { route: "/c", p95: 200, requests: 50, errorRate: null }),
];

describe("viewRows", () => {
  it("sorts by the toggle, worst first", () => {
    const all = { service: null, method: null };
    expect(viewRows(ROWS, { ...all, sort: ROUTE_SORT.p95 }).map((r) => r.route)).toEqual(["/b", "/c", "/a"]);
    expect(viewRows(ROWS, { ...all, sort: ROUTE_SORT.volume }).map((r) => r.route)).toEqual(["/c", "/a", "/b"]);
    expect(viewRows(ROWS, { ...all, sort: ROUTE_SORT.errors }).map((r) => r.route)).toEqual(["/a", "/b", "/c"]);
  });

  it("filters by service and method", () => {
    expect(viewRows(ROWS, { service: "pfa", method: "GET", sort: ROUTE_SORT.p95 }).map((r) => r.route)).toEqual(["/a"]);
  });
});

describe("fleet route param", () => {
  it("round-trips a route with spaces in it", () => {
    const key = { service: "pfa-nest-api", method: "GET", route: "/api/a b" };
    expect(parseFleetRouteParam(fleetRouteParam(key))).toEqual(key);
    expect(sameFleetRoute(parseFleetRouteParam(fleetRouteParam(key)), key)).toBe(true);
  });

  it("rejects a half value", () => {
    expect(parseFleetRouteParam("pfa GET")).toBeNull();
    expect(parseFleetRouteParam(null)).toBeNull();
  });
});
