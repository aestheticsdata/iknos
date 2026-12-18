import { hostInScope, parseHosts, serializeHosts, toggleHost } from "@lib/hostScope";
import { describe, expect, it } from "vitest";

const KNOWN = ["ks-5-canada", "ks-b"];

describe("parseHosts / serializeHosts", () => {
  it("reads an absent parameter as every host", () => {
    expect(parseHosts(null)).toEqual([]);
    expect(serializeHosts([])).toBeNull();
  });

  it("round-trips, dropping blanks and repeats", () => {
    expect(parseHosts("ks-b, ,ks-b,ks-5-canada")).toEqual(["ks-b", "ks-5-canada"]);
    expect(serializeHosts(["ks-b", "ks-5-canada"])).toBe("ks-b,ks-5-canada");
  });
});

describe("toggleHost", () => {
  it("narrows the merged view to one host", () => {
    expect(toggleHost([], "ks-b", KNOWN)).toEqual(["ks-b"]);
  });

  it("goes back to every host when the last one is unchecked", () => {
    expect(toggleHost(["ks-b"], "ks-b", KNOWN)).toEqual([]);
  });

  it("writes every known host as no filter", () => {
    expect(toggleHost(["ks-b"], "ks-5-canada", KNOWN)).toEqual([]);
  });
});

describe("hostInScope", () => {
  it("keeps every host when none is picked, and only the picked ones otherwise", () => {
    expect(hostInScope([], "ks-b")).toBe(true);
    expect(hostInScope(["ks-5-canada"], "ks-b")).toBe(false);
  });
});
