import { TREND } from "@lib/interfaces/variationTypes";
import { formatVariation, variation } from "@lib/variation";
import { describe, expect, it } from "vitest";

describe("variation", () => {
  it("reads a rise and a fall as ratios of the previous period", () => {
    expect(variation(120, 100)).toEqual({ ratio: 0.2, trend: TREND.up });
    expect(variation(75, 100)).toEqual({ ratio: -0.25, trend: TREND.down });
  });

  it("calls a sub-half-percent move flat", () => {
    expect(variation(1002, 1000)).toEqual({ ratio: 0, trend: TREND.flat });
  });

  it("gives no ratio against an empty previous period", () => {
    expect(variation(5, 0)).toEqual({ ratio: null, trend: TREND.up });
    expect(variation(0, 0)).toEqual({ ratio: null, trend: TREND.flat });
  });
});

describe("formatVariation", () => {
  it("signs with a plus or a typographic minus", () => {
    expect(formatVariation(variation(120, 100))).toBe("+20 %");
    expect(formatVariation(variation(75, 100))).toBe("−25 %");
    expect(formatVariation(variation(100, 100))).toBe("0 %");
    expect(formatVariation(variation(3, 0))).toBeNull();
  });
});
