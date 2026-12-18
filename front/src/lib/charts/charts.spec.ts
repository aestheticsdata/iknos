import { describe, expect, it } from "vitest";
import { foldSum } from "./barGeometry";
import { areaPath, curvePath } from "./curvePath";

describe("foldSum", () => {
  it("sums sixty minutes into twenty bars of three, and keeps a short tail", () => {
    const folded = foldSum(
      Array.from({ length: 60 }, () => 1),
      3,
    );
    expect(folded).toHaveLength(20);
    expect(folded.every((n) => n === 3)).toBe(true);
    expect(foldSum([1, 2, 3, 4], 3)).toEqual([6, 4]);
  });
});

describe("curvePath", () => {
  /** Every y a cubic segment of `d` reaches, sampled — what the stroke actually passes through. */
  const sampledYs = (d: string): number[] => {
    const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    const ys: number[] = [];
    let y0 = numbers[1];
    for (let i = 2; i + 5 < numbers.length + 1; i += 6) {
      const [, c1, , c2, , y1] = numbers.slice(i, i + 6);
      for (let t = 0; t <= 1; t += 0.05) {
        const u = 1 - t;
        ys.push(u * u * u * y0 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * y1);
      }
      y0 = y1;
    }
    return ys;
  };

  it("never goes below the baseline when a series drops to zero and climbs back", () => {
    // y grows downward: the baseline is y = 50.
    const points = [0, 40, 0, 0, 45, 2, 0].map((v, i) => ({ x: i * 10, y: 50 - v }));
    for (const y of sampledYs(curvePath(points))) expect(y).toBeLessThanOrEqual(50 + 1e-9);
  });

  it("degrades to a move or a line for one or two points", () => {
    expect(curvePath([])).toBe("");
    expect(curvePath([{ x: 1, y: 2 }])).toBe("M1,2");
    expect(
      curvePath([
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ]),
    ).toBe("M0,0L10,5");
  });

  it("closes the area down to the baseline", () => {
    const d = areaPath(
      [
        { x: 0, y: 10 },
        { x: 10, y: 5 },
        { x: 20, y: 8 },
      ],
      30,
    );
    expect(d.endsWith("L20,30L0,30Z")).toBe(true);
  });
});
