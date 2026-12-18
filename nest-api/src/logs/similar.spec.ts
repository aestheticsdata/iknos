import { describe, expect, it } from "vitest";
import { likePatternOf, PATTERN_PREFIX } from "./similar";

describe("likePatternOf", () => {
  it("turns numbers, hex ids and UUIDs into wildcards", () => {
    expect(likePatternOf("upstream timeout after 10004 ms")).toBe("upstream timeout after % ms");
    expect(likePatternOf("job 3f2a9c1e0b failed for 123e4567-e89b-12d3-a456-426614174000")).toBe("job % failed for %");
  });

  it("escapes the LIKE wildcards in the literal text", () => {
    expect(likePatternOf("disk 100% full on /var_log")).toBe("disk %\\% full on /var\\_log");
  });

  it("collapses adjacent wildcards", () => {
    expect(likePatternOf("1 2 3")).toBe("% % %");
    expect(likePatternOf("v1.2-3")).toBe("v%");
  });

  it("matches anything past the prefix of a long message", () => {
    const pattern = likePatternOf("x".repeat(PATTERN_PREFIX + 50));
    expect(pattern).toBe(`${"x".repeat(PATTERN_PREFIX)}%`);
  });
});
