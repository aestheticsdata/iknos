import { allMissing, MISSING, orMissing } from "@lib/missing";
import { describe, expect, it } from "vitest";
import { assignSeries, foldOther, heatOpacity, logTicks, OTHER, PLOT, SERIES_COLORS, stateSegments } from "./plot";

describe("assignSeries", () => {
  it("gives the first four entities the palette in its fixed order", () => {
    const series = assignSeries(["hodos", "auscult", "groma"], "Other");
    expect(series.map((s) => s.color)).toEqual(SERIES_COLORS.slice(0, 3));
    expect(series.map((s) => s.key)).toEqual(["hodos", "auscult", "groma"]);
  });

  it("folds a fifth entity and beyond into one Other series", () => {
    const series = assignSeries(["a", "b", "c", "d", "e", "f"], "Other");
    expect(series).toHaveLength(5);
    expect(series.at(-1)).toEqual({ key: OTHER.key, label: "Other", color: OTHER.color });
  });
});

describe("foldOther", () => {
  it("sums the series that are not kept", () => {
    expect(foldOther({ a: 1, b: 2, c: 3, d: 4 }, ["a", "b"])).toEqual({ a: 1, b: 2, other: 7 });
  });

  it("adds no Other key when nothing was folded", () => {
    expect(foldOther({ a: 1 }, ["a"])).toEqual({ a: 1 });
  });
});

describe("heatOpacity", () => {
  it("spreads the range between the floor and full", () => {
    expect(heatOpacity(0, { min: 0, max: 100 })).toBe(PLOT.heatFloor);
    expect(heatOpacity(100, { min: 0, max: 100 })).toBe(1);
  });

  it("clamps values outside the scale", () => {
    expect(heatOpacity(150, { min: 0, max: 100 })).toBe(1);
    expect(heatOpacity(-5, { min: 0, max: 100 })).toBe(PLOT.heatFloor);
  });

  it("draws a flat scale at full strength", () => {
    expect(heatOpacity(3, { min: 3, max: 3 })).toBe(1);
  });
});

describe("stateSegments", () => {
  const window = { from: 0, to: 100 };

  it("holds each state until the next change", () => {
    const changes = [
      { at: 20, state: "firing" },
      { at: 60, state: "ok" },
    ];
    expect(stateSegments(changes, window, "ok")).toEqual([
      { start: 0, end: 20, state: "ok" },
      { start: 20, end: 60, state: "firing" },
      { start: 60, end: 100, state: "ok" },
    ]);
  });

  it("opens in the state of the last change before the window", () => {
    expect(stateSegments([{ at: -10, state: "firing" }], window, "ok")).toEqual([
      { start: 0, end: 100, state: "firing" },
    ]);
  });

  it("ignores repeats and changes after the window", () => {
    const changes = [
      { at: 30, state: "ok" },
      { at: 120, state: "firing" },
    ];
    expect(stateSegments(changes, window, "ok")).toEqual([{ start: 0, end: 100, state: "ok" }]);
  });
});

describe("logTicks", () => {
  it("covers the range with powers of ten", () => {
    expect(logTicks(150, 3_600_000)).toEqual([100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000]);
  });

  it("has no ticks for a range a log scale cannot draw", () => {
    expect(logTicks(0, 10)).toEqual([]);
    expect(logTicks(10, 1)).toEqual([]);
  });
});

describe("orMissing", () => {
  it("formats a present value, zero included", () => {
    expect(orMissing(0, (n) => `${n} ms`)).toBe("0 ms");
  });

  it("dashes an absent one", () => {
    expect(orMissing(null, String)).toBe(MISSING);
    expect(orMissing(undefined, String)).toBe(MISSING);
  });

  it("tells a fully missing group apart", () => {
    expect(allMissing([null, undefined])).toBe(true);
    expect(allMissing([null, 0])).toBe(false);
  });
});
