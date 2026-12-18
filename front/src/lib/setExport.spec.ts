import { describe, expect, it } from "vitest";
import { exportFileName } from "./setExport";

describe("exportFileName", () => {
  it("slugs the set name", () => {
    expect(exportFileName("Checkout — regressions (v2)")).toBe("checkout-regressions-v2.json");
  });

  it("falls back when nothing is left", () => {
    expect(exportFileName("———")).toBe("test-set.json");
  });
});
