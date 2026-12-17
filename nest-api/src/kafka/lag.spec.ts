import { describe, expect, it } from "vitest";
import { groupLag, keptMessages } from "./lag";

const w = (partition: number, low: number, high: number) => ({ partition, low: BigInt(low), high: BigInt(high) });

describe("groupLag", () => {
  it("sums what each partition has past the committed offset", () => {
    expect(
      groupLag(
        [w(0, 0, 100), w(1, 0, 50)],
        [
          { partition: 0, offset: 90n },
          { partition: 1, offset: 50n },
        ],
      ),
    ).toBe(10);
  });

  it("counts a partition never committed on from its low watermark", () => {
    expect(groupLag([w(0, 20, 100)], [{ partition: 0, offset: null }])).toBe(80);
    expect(groupLag([w(0, 20, 100)], [])).toBe(80);
  });

  it("counts from the low watermark when retention went past the committed offset", () => {
    expect(groupLag([w(0, 500, 600)], [{ partition: 0, offset: 10n }])).toBe(100);
  });

  it("is zero when the group is caught up", () => {
    expect(groupLag([w(0, 0, 7)], [{ partition: 0, offset: 7n }])).toBe(0);
  });
});

describe("keptMessages", () => {
  it("is what the topic still holds", () => {
    expect(keptMessages([w(0, 3, 5), w(1, 0, 0)])).toBe(2);
  });
});
