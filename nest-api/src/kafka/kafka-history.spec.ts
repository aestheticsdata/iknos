import { describe, expect, it } from "vitest";
import { grewBy, inPerSecond, kafkaHistory, totalGrowth } from "./kafka-history";
import { SELF_METRIC } from "./metrics-text";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 18, 10, 0);

describe("kafka history", () => {
  it("counts a counter that went down as reset to zero", () => {
    expect(grewBy(10, 15)).toBe(5);
    expect(grewBy(500, 3)).toBe(3);
    expect(totalGrowth([10, 15, 2, 6])).toBe(5 + 2 + 4);
    expect(totalGrowth([7])).toBeNull();
  });

  it("buckets produced and consumed as offset growth, lag as the bucket's reading", () => {
    const rows = [
      { bucket: T0, name: SELF_METRIC.logsEndOffset, value: 100 },
      { bucket: T0 + STEP, name: SELF_METRIC.logsEndOffset, value: 160 },
      { bucket: T0, name: SELF_METRIC.writerCommitted, value: 98 },
      { bucket: T0 + STEP, name: SELF_METRIC.writerCommitted, value: 150 },
      { bucket: T0 + STEP, name: SELF_METRIC.writerLag, value: 10 },
    ];
    const history = kafkaHistory(rows, { from: T0, to: T0 + 3 * STEP, stepMs: STEP });
    expect(history.series.map((b) => [b.produced, b.consumed, b.lag])).toEqual([
      [null, null, null],
      [60, 52, 10],
      [null, null, null],
    ]);
    expect(history.produced).toBe(60);
    expect(history.consumed).toBe(52);
    expect(history.stored).toBeNull();
  });

  it("rates the newest hour in messages per second, ignoring empty buckets", () => {
    const series = [
      { t: "a", produced: 300, consumed: null, lag: null },
      { t: "b", produced: null, consumed: null, lag: null },
      { t: "c", produced: 600, consumed: null, lag: null },
    ];
    expect(inPerSecond(series, 2 * STEP, STEP)).toBe(600 / 300);
    expect(inPerSecond([], STEP, STEP)).toBeNull();
  });
});
