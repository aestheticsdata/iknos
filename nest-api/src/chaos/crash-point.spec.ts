import { describe, expect, it } from "vitest";
import { CRASH_POINT, crashCounter, parseCrashPlan } from "./crash-point";

describe("parseCrashPlan", () => {
  it("reads a point and a pass", () => {
    expect(parseCrashPlan("after-store:3")).toEqual({ point: CRASH_POINT.afterStore, nth: 3 });
  });

  it("is null when unset, unknown or malformed", () => {
    for (const raw of [undefined, "", "after-store", "elsewhere:2", "after-publish:0", "after-publish:x"]) {
      expect(parseCrashPlan(raw)).toBeNull();
    }
  });
});

describe("crashCounter", () => {
  it("fires on the named pass of the named point only", () => {
    const due = crashCounter({ point: CRASH_POINT.afterPublish, nth: 2 });
    expect(due(CRASH_POINT.afterStore)).toBe(false);
    expect(due(CRASH_POINT.afterPublish)).toBe(false);
    expect(due(CRASH_POINT.afterPublish)).toBe(true);
    expect(due(CRASH_POINT.afterPublish)).toBe(false);
  });

  it("never fires without a plan", () => {
    const due = crashCounter(null);
    expect(due(CRASH_POINT.afterStore)).toBe(false);
  });
});
