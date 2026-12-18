import { describe, expect, it } from "vitest";
import { easeOutCubic, formatFigure, splitFigure } from "./figure";

const roundTrip = (text: string) => {
  const figure = splitFigure(text);
  return figure === null ? null : formatFigure(figure, figure.value);
};

describe("figure", () => {
  it("reads the one number and writes it back in the same spelling", () => {
    for (const text of ["1 618", "3 841", "21%", "382 ms", "1.2 GB", "$4.20", "lag 0", "10 464", "-3.5%", "0,75 s"]) {
      expect(roundTrip(text)).toBe(text);
    }
  });

  it("counts through intermediate values without changing the format", () => {
    const figure = splitFigure("1 618 ev")!;
    expect(formatFigure(figure, 809.4)).toBe("809 ev");
    expect(formatFigure(figure, 12_345)).toBe("12 345 ev");
    const pct = splitFigure("97.5%")!;
    expect(formatFigure(pct, 0)).toBe("0.0%");
  });

  it("leaves alone a figure with no number or with several", () => {
    expect(splitFigure("—")).toBeNull();
    expect(splitFigure("2 / 3")).toBeNull();
    expect(splitFigure("12:30")).toBeNull();
  });

  it("eases out", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});
