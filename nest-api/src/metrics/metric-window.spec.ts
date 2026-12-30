import { describe, expect, it } from "vitest";
import { gridStart, planSource, ROLLUP_MS, windowsFor } from "./metric-window";

/**
 * Which table answers a range, and where the two are cut (IKN-13).
 *
 * `now` and the retention window are parameters precisely so these cases can exist: the cliff is
 * otherwise three days behind whenever the suite happens to run, and the interesting question is
 * always where `from` falls relative to it.
 */

const NOW = new Date("2026-08-23T12:00:00.000Z");
const RAW_DAYS = 3;
/** The oldest instant raw samples can be relied on, given the two above: today and the two days before it. */
const CLIFF = new Date("2026-08-21T00:00:00.000Z");

const ago = (ms: number) => new Date(NOW.getTime() - ms);

const HOUR = 3_600_000;
const DAY = 86_400_000;

describe("planSource", () => {
  it("answers a recent range from the raw table, on the log histogram's own grid", () => {
    const plan = planSource({ from: ago(HOUR), to: NOW, now: NOW, rawWindowDays: RAW_DAYS });

    // One hour at sixty buckets is a minute each — `chooseBucketMs`, shared with IKN-19 so that
    // two charts on the same screen are not laid out on two different ideas of a readable axis.
    expect(plan).toEqual({ bucketMs: 60_000, buckets: 60, boundary: 0, source: "raw" });
  });

  it("answers a range entirely older than the raw window from the rollups", () => {
    const plan = planSource({ from: ago(30 * DAY), to: ago(10 * DAY), now: NOW, rawWindowDays: RAW_DAYS });

    expect(plan.source).toBe("rollup");
    expect(plan.boundary).toBe(plan.buckets);
    // Twenty days at the 170-bar ceiling (IKN-86) is six hours a bar, already a whole number of hours.
    expect(plan.bucketMs).toBe(6 * HOUR);
  });

  it("cuts a range that straddles the cliff, and cuts it on a bucket boundary", () => {
    const from = ago(7 * DAY);
    const plan = planSource({ from, to: NOW, now: NOW, rawWindowDays: RAW_DAYS });

    expect(plan.source).toBe("mixed");
    expect(plan.bucketMs).toBe(HOUR);
    expect(plan.buckets).toBe(168);
    // Four days and a half of hourly rollups, then the raw samples of the three days kept.
    expect(plan.boundary).toBe(108);
    expect(gridStart(from, plan.bucketMs, plan.boundary)).toEqual(CLIFF);
  });

  it("gives the bucket the cliff falls inside to the rollups", () => {
    // Rounded up, because a bucket straddling the cliff has raw rows for only part of itself, and
    // half an interval reported as a whole one is a dip in the chart at exactly the point a reader
    // would otherwise be told to distrust.
    const from = new Date(CLIFF.getTime() - 30 * 60_000);
    const plan = planSource({ from, to: new Date(CLIFF.getTime() + 30 * 60_000), now: NOW, rawWindowDays: RAW_DAYS });

    expect(plan.bucketMs).toBe(ROLLUP_MS);
    expect(plan.buckets).toBe(1);
    expect(plan.boundary).toBe(1);
    expect(plan.source).toBe("rollup");
  });

  it("never asks an hourly aggregate for a finer interval than it has", () => {
    // Twelve hours would naturally bucket at five minutes. Reaching past the cliff forces the
    // hour, because four empty bars beside every full one is not a chart.
    const plan = planSource({ from: ago(3 * DAY + 12 * HOUR), to: ago(3 * DAY), now: NOW, rawWindowDays: RAW_DAYS });

    expect(plan.bucketMs).toBe(ROLLUP_MS);
    expect(plan.source).toBe("rollup");
  });

  it("leaves the grid alone when nothing comes from the rollups", () => {
    // The same twelve hours, entirely inside the raw window: five-minute buckets, as chosen.
    const plan = planSource({ from: ago(12 * HOUR), to: NOW, now: NOW, rawWindowDays: RAW_DAYS });

    expect(plan.bucketMs).toBe(300_000);
    expect(plan.source).toBe("raw");
  });
});

describe("windowsFor", () => {
  it("primes the raw window with one interval before the range", () => {
    const from = ago(HOUR);
    const plan = planSource({ from, to: NOW, now: NOW, rawWindowDays: RAW_DAYS });
    const { raw, rollup } = windowsFor(from, NOW, plan);

    expect(rollup).toBeNull();
    // Without that extra minute the first bar of every chart would be empty for no visible reason:
    // a counter's first reading is a total, not an increment.
    expect(raw).toEqual({ from: new Date(from.getTime() - 60_000), to: NOW });
  });

  it("primes the rollup window instead when the rollups answer the start of the range", () => {
    const from = ago(30 * DAY);
    const to = ago(10 * DAY);
    const plan = planSource({ from, to, now: NOW, rawWindowDays: RAW_DAYS });
    const { raw, rollup } = windowsFor(from, to, plan);

    expect(raw).toBeNull();
    expect(rollup).toEqual({ from: new Date(from.getTime() - plan.bucketMs), to });
  });

  it("hands the two sources adjacent windows — no overlap at the seam, and no gap", () => {
    const from = ago(7 * DAY);
    const plan = planSource({ from, to: NOW, now: NOW, rawWindowDays: RAW_DAYS });
    const { raw, rollup } = windowsFor(from, NOW, plan);

    expect(rollup).not.toBeNull();
    expect(raw).not.toBeNull();
    // Adjacent, to the millisecond. Overlapping them by a bucket to prime the raw side separately
    // would put two readings of one series in one interval, and the counter walk would difference
    // them against each other — a spurious increment on every chart wide enough to have a seam.
    expect(rollup?.to).toEqual(raw?.from);
    expect(raw?.from).toEqual(CLIFF);
    expect(raw?.to).toEqual(NOW);
    expect(rollup?.from).toEqual(new Date(from.getTime() - plan.bucketMs));
  });
});

describe("gridStart", () => {
  it("indexes intervals from the start of the range, with −1 as the priming interval", () => {
    const from = new Date("2026-08-23T12:00:00.000Z");

    expect(gridStart(from, HOUR, 0)).toEqual(from);
    expect(gridStart(from, HOUR, 2)).toEqual(new Date("2026-08-23T14:00:00.000Z"));
    expect(gridStart(from, HOUR, -1)).toEqual(new Date("2026-08-23T11:00:00.000Z"));
  });
});

describe("planSource at the rollup horizon (IKN-20)", () => {
  // A week inside a two-week raw window: the grid is hourly (IKN-86), and no cliff is in play.
  const WIDE_RAW_DAYS = 14;

  it("reads every finished hour of an hourly grid from the rollups, and only the tail raw", () => {
    const from = ago(7 * DAY);
    const rolledThrough = ago(2 * HOUR);
    const plan = planSource({ from, to: NOW, now: NOW, rawWindowDays: WIDE_RAW_DAYS, rolledThrough });

    expect(plan.bucketMs).toBe(HOUR);
    expect(plan.source).toBe("mixed");
    // 168 hourly buckets; the rollups own the 166 that end at or before the horizon.
    expect(plan.boundary).toBe(166);
  });

  it("leaves a bucket the rollups only half cover to the raw table", () => {
    const from = ago(7 * DAY);
    const plan = planSource({
      from,
      to: NOW,
      now: NOW,
      rawWindowDays: WIDE_RAW_DAYS,
      rolledThrough: ago(90 * 60_000),
    });
    expect(plan.boundary).toBe(166);
  });

  it("does not touch a grid finer than an hour, which the rollups cannot draw", () => {
    const plan = planSource({ from: ago(HOUR), to: NOW, now: NOW, rawWindowDays: RAW_DAYS, rolledThrough: ago(1) });
    expect(plan.source).toBe("raw");
    expect(plan.boundary).toBe(0);
  });

  it("never pulls the cut back before the retention cliff", () => {
    const from = ago(7 * DAY);
    const cliffOnly = planSource({ from, to: NOW, now: NOW, rawWindowDays: RAW_DAYS });
    const withHorizon = planSource({ from, to: NOW, now: NOW, rawWindowDays: RAW_DAYS, rolledThrough: ago(6 * DAY) });
    expect(withHorizon.boundary).toBe(cliffOnly.boundary);
  });
});

describe("planSource when one day of raw samples is kept (IKN-159)", () => {
  const plannedAt = (time: string, rangeMs: number) => {
    const now = new Date(`2026-08-23T${time}:00.000Z`);
    const from = new Date(+now - rangeMs);
    return { from, plan: planSource({ from, to: now, now, rawWindowDays: 1, rolledThrough: null }) };
  };

  it("reads yesterday's half of a day's chart from the rollups, since the purge dropped it", () => {
    const { from, plan } = plannedAt("12:00", DAY);

    expect(plan).toEqual({ bucketMs: HOUR, buckets: 24, boundary: 12, source: "mixed" });
    expect(gridStart(from, plan.bucketMs, plan.boundary)).toEqual(new Date("2026-08-23T00:00:00.000Z"));
  });

  it("reads a range that starts after midnight from the raw samples, on its fine grid", () => {
    expect(plannedAt("12:00", 12 * HOUR).plan.source).toBe("raw");
  });

  it("keeps a ten-minute window across midnight raw: the purge has not run yet", () => {
    expect(plannedAt("00:05", 10 * 60_000).plan).toMatchObject({ bucketMs: 60_000, source: "raw" });
    expect(plannedAt("03:00", 10 * 60_000).plan).toMatchObject({ bucketMs: 60_000, source: "raw" });
  });
});
