import { describe, expect, it } from "vitest";
import { routeDigest, seriesStats } from "./serviceOverview";

import type { RouteRow } from "./metricsTypes";

const route = (route: string, requests: number) =>
  ({
    method: "GET",
    route,
    requests,
    rate: null,
    p50: null,
    p95: null,
    p99: null,
    errorRate: null,
    share: null,
  }) as RouteRow;

describe("service overview", () => {
  it("averages and peaks the buckets that were read, skipping gaps", () => {
    expect(
      seriesStats([
        { t: "a", v: 2 },
        { t: "b", v: null },
        { t: "c", v: 4 },
      ]),
    ).toEqual({ avg: 3, peak: 4 });
    expect(seriesStats([{ t: "a", v: null }])).toEqual({ avg: null, peak: null });
  });

  it("totals requests and puts the busiest routes first", () => {
    const digest = routeDigest([route("/a", 3), route("/b", 10), route("/c", 1)], 2);
    expect(digest.requests).toBe(14);
    expect(digest.top.map((row) => row.route)).toEqual(["/b", "/a"]);
  });
});
