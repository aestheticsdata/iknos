import { SERVICE_STATUS } from "@contracts/castellum";
import { describe, expect, it } from "vitest";
import {
  figuresFromAccessLog,
  figuresFromSignals,
  healthOf,
  isLogRead,
  pointsFromAccessLog,
  pointsFromSignals,
  seriesGrid,
} from "./castellum-rules";

const NOW = new Date("2026-12-29T12:00:00.000Z");
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

describe("healthOf", () => {
  it("follows a current probe, pass or fail", () => {
    expect(healthOf({ probe: { at: ago(20), ok: true }, scrapedAt: null }, NOW)).toEqual({
      status: SERVICE_STATUS.up,
      checkedAt: ago(20).toISOString(),
    });
    expect(healthOf({ probe: { at: ago(90), ok: false }, scrapedAt: null }, NOW).status).toBe(SERVICE_STATUS.down);
  });

  it("lets a failed probe win over a scrape that worked, and gives the later time", () => {
    expect(healthOf({ probe: { at: ago(30), ok: false }, scrapedAt: ago(5) }, NOW)).toEqual({
      status: SERVICE_STATUS.down,
      checkedAt: ago(5).toISOString(),
    });
  });

  it("says up from a current scrape alone", () => {
    expect(healthOf({ probe: null, scrapedAt: ago(30) }, NOW).status).toBe(SERVICE_STATUS.up);
  });

  it("says unknown, never down, once the news is old, and still says when it came", () => {
    expect(healthOf({ probe: { at: ago(91), ok: false }, scrapedAt: ago(3600) }, NOW)).toEqual({
      status: SERVICE_STATUS.unknown,
      checkedAt: ago(91).toISOString(),
    });
    expect(healthOf({ probe: null, scrapedAt: null }, NOW)).toEqual({
      status: SERVICE_STATUS.unknown,
      checkedAt: null,
    });
  });
});

describe("the figures", () => {
  const signal = (value: number | null) => ({ value, points: [] });

  it("turns requests a second and a percentage into requests a minute and a ratio", () => {
    expect(figuresFromSignals({ throughput: signal(0.5), errorRate: signal(25), p95: signal(41.237) })).toEqual({
      requestsPerMinute: 30,
      errorRate: 0.25,
      p95Ms: 41.24,
    });
  });

  it("keeps a missing signal missing", () => {
    expect(figuresFromSignals({ throughput: signal(null), errorRate: signal(null), p95: signal(null) })).toEqual({
      requestsPerMinute: null,
      errorRate: null,
      p95Ms: null,
    });
  });

  it("counts access lines over the ten minutes, and has no error rate without a request", () => {
    expect(figuresFromAccessLog({ requests: 25, errors5xx: 5, p95Ms: 80 })).toEqual({
      requestsPerMinute: 2.5,
      errorRate: 0.2,
      p95Ms: 80,
    });
    expect(figuresFromAccessLog({ requests: 0, errors5xx: 0, p95Ms: null })).toEqual({
      requestsPerMinute: 0,
      errorRate: null,
      p95Ms: null,
    });
  });
});

describe("isLogRead", () => {
  const since = ago(600);
  const own = { host: "ks-b", logGlob: "/var/log/nginx/a.log" };
  const shared = { host: "ks-b", logGlob: null };

  it("needs the site's own collector to have stored something in the window", () => {
    expect(isLogRead(shared, [{ host: "ks-b", filePath: "/x", updatedAt: ago(10) }], since)).toBe(true);
    expect(isLogRead(shared, [{ host: "ks-b", filePath: "/x", updatedAt: ago(601) }], since)).toBe(false);
    expect(isLogRead(shared, [{ host: "ks-5-canada", filePath: "/x", updatedAt: ago(10) }], since)).toBe(false);
  });

  it("needs a log of its own to have been read once, however long ago", () => {
    const busy = { host: "ks-b", filePath: "/x", updatedAt: ago(10) };
    expect(isLogRead(own, [busy], since)).toBe(false);
    expect(isLogRead(own, [busy, { host: "ks-b", filePath: own.logGlob, updatedAt: ago(9000) }], since)).toBe(true);
  });
});

describe("a series", () => {
  const from = new Date("2026-12-29T00:00:00.000Z");

  it("keeps the units of the current figures, and the holes of the app's own counters", () => {
    const signal = (...values: (number | null)[]) => ({
      value: null,
      points: values.map((v, index) => ({ t: new Date(from.getTime() + index * 60_000).toISOString(), v })),
    });
    const points = pointsFromSignals({
      throughput: signal(null, 0.5),
      errorRate: signal(null, 25),
      p95: signal(null, 12.345),
    });
    expect(points).toEqual([
      { at: "2026-12-29T00:00:00.000Z", requestsPerMinute: null, errorRate: null, p95Ms: null },
      { at: "2026-12-29T00:01:00.000Z", requestsPerMinute: 30, errorRate: 0.25, p95Ms: 12.35 },
    ]);
  });

  it("tells an interval without a request from one that nobody watched", () => {
    const grid = seriesGrid(from, new Date(from.getTime() + 86_400_000));
    expect(grid).toMatchObject({ bucketMs: 1_800_000, buckets: 48 });
    const points = pointsFromAccessLog(grid, {
      counts: new Map([[0, { requests: 60, errors5xx: 6, p95Ms: 40 }]]),
      watched: new Set([0, 1]),
    });
    expect(points).toHaveLength(48);
    expect(points.slice(0, 3)).toEqual([
      { at: "2026-12-29T00:00:00.000Z", requestsPerMinute: 2, errorRate: 0.1, p95Ms: 40 },
      { at: "2026-12-29T00:30:00.000Z", requestsPerMinute: 0, errorRate: null, p95Ms: null },
      { at: "2026-12-29T01:00:00.000Z", requestsPerMinute: null, errorRate: null, p95Ms: null },
    ]);
  });
});
