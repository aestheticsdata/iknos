import { describe, expect, it } from "vitest";
import { firingPeriods, stateSegments, timelineRows } from "./alert-timeline";

import type { AlertChange } from "./interfaces/alert-screen-types";

const at = (h: number) => new Date(Date.UTC(2026, 11, 18, h));
const BOUNDS = { from: at(0), to: at(10) };

const change = (alertId: number, h: number, fromState: string | null, toState: string): AlertChange => ({
  alertId,
  ts: at(h),
  fromState,
  toState,
  severity: "critical",
  title: "Health check failing",
});

describe("firingPeriods", () => {
  it("opens on firing, closes on leaving it, and stays open while it fires", () => {
    const periods = firingPeriods(
      [change(1, 1, "pending", "firing"), change(1, 3, "firing", "resolved"), change(2, 5, "pending", "firing")],
      BOUNDS,
    );
    expect(periods.map((p) => [p.alertId, p.from, p.to])).toEqual([
      [1, at(1).toISOString(), at(3).toISOString()],
      [2, at(5).toISOString(), null],
    ]);
  });

  it("starts at the window's edge an alert already firing when it opened", () => {
    const [period] = firingPeriods([change(3, 2, "firing", "resolved")], BOUNDS);
    expect(period).toMatchObject({ from: at(0).toISOString(), to: at(2).toISOString() });
  });
});

describe("timelineRows", () => {
  it("groups periods per service, busiest first", () => {
    const periods = firingPeriods(
      [change(1, 1, null, "firing"), change(2, 2, null, "firing"), change(3, 3, null, "firing")],
      BOUNDS,
    );
    const rows = timelineRows(
      periods,
      new Map([
        [1, "pfa-nest-api"],
        [2, "bkmk-nest-api"],
        [3, "bkmk-nest-api"],
      ]),
    );
    expect(rows.map((row) => [row.service, row.periods.length])).toEqual([
      ["bkmk-nest-api", 2],
      ["pfa-nest-api", 1],
    ]);
  });
});

describe("stateSegments", () => {
  it("covers the window with contiguous states, ok outside the episode", () => {
    const segments = stateSegments(
      [change(1, 2, null, "pending"), change(1, 3, "pending", "firing"), change(1, 6, "firing", "resolved")],
      BOUNDS,
      "ok",
    );
    expect(segments.map((s) => s.state)).toEqual(["ok", "pending", "firing", "ok"]);
    expect(segments[0].from).toBe(at(0).toISOString());
    expect(segments.at(-1)?.to).toBe(at(10).toISOString());
  });
});
