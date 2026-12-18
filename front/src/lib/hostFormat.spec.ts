import { describe, expect, it } from "vitest";
import { DISK_INK, diskInk, formatHostPct, formatLoad } from "./hostFormat";

describe("formatHostPct", () => {
  it("keeps one decimal, so 84.6 never prints as a breach of 85", () => {
    expect(formatHostPct(84.6)).toBe("84.6");
    expect(formatHostPct(5)).toBe("5.0");
  });

  it("prints absence as absence, never 0.0", () => {
    expect(formatHostPct(null)).toBe("—");
  });
});

describe("formatLoad", () => {
  it("prints two decimals, as uptime does", () => {
    expect(formatLoad(0.4)).toBe("0.40");
    expect(formatLoad(12.345)).toBe("12.35");
  });
});

describe("diskInk", () => {
  const lines = { warnPct: 85, criticalPct: 95 };

  it("follows the disk_space rule's lines, inclusive", () => {
    expect(diskInk(84.9, lines)).toBe(DISK_INK.ok);
    expect(diskInk(85, lines)).toBe(DISK_INK.warning);
    expect(diskInk(95, lines)).toBe(DISK_INK.critical);
  });
});
