import { describe, expect, it } from "vitest";
import { aggregate } from "./aggregate";
import { combineOverview } from "./overview";
import { DIRECT_SOURCE } from "./referrer";

import type { AccessRow, TrafficWindow } from "./interfaces/traffic-types";

const to = new Date("2026-10-31T09:00:00Z");
const WINDOW: TrafficWindow = {
  from: new Date(+to - 7 * 86_400_000),
  to,
  tz: "Europe/Paris",
  retentionDays: 30,
  now: to,
};

const visit = (ip: string, referrer: string | null): AccessRow => ({
  ts: new Date(+to - 3_600_000),
  clientIp: ip,
  httpMethod: "GET",
  route: "/",
  statusCode: 200,
  referrer,
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
  bytes: 100,
  query: null,
});

const PREVIOUS = { visitorDays: 1, pageViews: 3, requests: 4, humanRequests: 4 };

describe("combineOverview", () => {
  const a = aggregate([visit("192.0.2.1", "https://news.ycombinator.com/")], WINDOW);
  const b = aggregate([visit("192.0.2.2", null), visit("192.0.2.3", "https://news.ycombinator.com/x")], WINDOW);
  const combined = combineOverview([
    { traffic: a, previous: PREVIOUS },
    { traffic: b, previous: PREVIOUS },
  ]);

  it("sums both periods across sites", () => {
    expect(combined.totals).toEqual({ visitorDays: 3, pageViews: 3, requests: 3, humanRequests: 3 });
    expect(combined.previous).toEqual({ visitorDays: 2, pageViews: 6, requests: 8, humanRequests: 8 });
  });

  it("sums the series bucket by bucket", () => {
    expect(combined.series).toHaveLength(a.series.length);
    expect(combined.series.reduce((sum, point) => sum + (point.visitorDays ?? 0), 0)).toBe(3);
  });

  it("lists outside sources only, busiest first", () => {
    expect(combined.topSources).toEqual([{ name: "Hacker News", visitorDays: 2 }]);
    expect(combined.topSources.some((source) => source.name === DIRECT_SOURCE)).toBe(false);
  });

  it("answers no site with zeros and an empty series", () => {
    expect(combineOverview([])).toEqual({
      totals: { visitorDays: 0, pageViews: 0, requests: 0, humanRequests: 0 },
      previous: { visitorDays: 0, pageViews: 0, requests: 0, humanRequests: 0 },
      series: [],
      topSources: [],
    });
  });
});
