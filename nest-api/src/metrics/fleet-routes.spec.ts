import { describe, expect, it } from "vitest";
import { fleetKpis, fleetRows } from "./fleet-routes";

import type { RouteRow } from "@contracts/route-metrics";

const row = (route: string, requests: number, p95: number | null, errorRate: number | null): RouteRow => ({
  method: "GET",
  route,
  requests,
  rate: null,
  p50: null,
  p95,
  p99: null,
  errorRate,
  share: null,
});

const LISTS = [
  { service: "pfa-nest-api", routes: [row("/a", 100, 50, 10), row("/b", 300, 150, 0)] },
  { service: "bkmk-nest-api", routes: [row("/c", 600, 400, 5), row("/idle", 0, null, null)] },
];

describe("fleetRows", () => {
  it("tags each route with its service, slowest p95 first", () => {
    expect(fleetRows(LISTS).map((r) => `${r.service}${r.route}`)).toEqual([
      "bkmk-nest-api/c",
      "pfa-nest-api/b",
      "pfa-nest-api/a",
      "bkmk-nest-api/idle",
    ]);
  });
});

describe("fleetKpis", () => {
  it("sums requests and errors, weights p95 by requests and names the slowest route", () => {
    const kpis = fleetKpis(fleetRows(LISTS), { from: new Date(0), to: new Date(1000_000) });
    expect(kpis.requests).toBe(1000);
    expect(kpis.ratePerSec).toBe(1);
    expect(kpis.errors).toBe(40);
    expect(kpis.errorRate).toBe(4);
    expect(kpis.p95WeightedMs).toBe((100 * 50 + 300 * 150 + 600 * 400) / 1000);
    expect(kpis.slowest).toEqual({ service: "bkmk-nest-api", method: "GET", route: "/c", p95: 400 });
  });

  it("answers nulls, not zeros, when nothing was called", () => {
    const kpis = fleetKpis([], { from: new Date(0), to: new Date(1000) });
    expect(kpis).toMatchObject({ requests: 0, errorRate: null, p95WeightedMs: null, slowest: null });
  });
});
