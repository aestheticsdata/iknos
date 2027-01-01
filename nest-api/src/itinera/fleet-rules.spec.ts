import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { fleetWindow, healthPaths, MAX_FLEET_APPS, percentilesOf, toAppTraffic, toFleetQuery } from "./fleet-rules";

const ZONE = { timeZone: "Europe/Paris" };
const cell = (durationMs: number | null, calls = 1) => ({ slot: 0, quarter: 0, durationMs, bin: null, calls });

describe("toFleetQuery", () => {
  it("reads each app's host and path, in order", () => {
    const { apps } = toFleetQuery({ ...ZONE, apps: "arca.1991computer.com/api,life.1991computer.com/api/,x.test/" });
    expect(apps).toEqual([
      { host: "arca.1991computer.com", path: "/api" },
      { host: "life.1991computer.com", path: "/api" },
      { host: "x.test", path: "" },
    ]);
  });

  it("refuses no app, too many, an app without a path and a missing time zone", () => {
    expect(() => toFleetQuery({ ...ZONE, apps: "" })).toThrow(BadRequestException);
    expect(() => toFleetQuery({ ...ZONE, apps: new Array(MAX_FLEET_APPS + 1).fill("a.b/api").join() })).toThrow(
      BadRequestException,
    );
    expect(() => toFleetQuery({ ...ZONE, apps: "arca.1991computer.com" })).toThrow(BadRequestException);
    expect(() => toFleetQuery({ ...ZONE, apps: "https://arca.1991computer.com/api?x=1" })).toThrow(BadRequestException);
    expect(() => toFleetQuery({ apps: "arca.1991computer.com/api" })).toThrow(BadRequestException);
  });
});

describe("fleetWindow", () => {
  it("is the 24 hours that end on the last whole minute", () => {
    const window = fleetWindow(new Date("2026-12-31T15:07:42.123Z"), "UTC");
    expect(window.from.toISOString()).toBe("2026-12-30T15:07:00.000Z");
    expect(window.to.toISOString()).toBe("2026-12-31T15:07:00.000Z");
  });
});

describe("healthPaths", () => {
  it("adds the app's own health path to the two usual ones, once", () => {
    expect(healthPaths("/api")).toEqual(["/health", "/api/health"]);
    expect(healthPaths("/pfa/api")).toEqual(["/health", "/api/health", "/pfa/api/health"]);
  });
});

describe("percentilesOf", () => {
  it("answers durations that were measured, by nearest rank", () => {
    const cells = Array.from({ length: 100 }, (_, index) => cell(100 - index));
    expect(percentilesOf(cells)).toEqual({ p10: 10, p25: 25, p50: 50, p75: 75, p90: 90, p95: 95 });
    expect(percentilesOf([cell(7)])).toEqual({ p10: 7, p25: 7, p50: 7, p75: 7, p90: 7, p95: 7 });
  });

  it("weighs a duration by its calls, and leaves out the lines that were not timed", () => {
    expect(percentilesOf([cell(5, 90), cell(400, 10), cell(null, 1000)])).toMatchObject({ p90: 5, p95: 400 });
    expect(percentilesOf([cell(null, 3)])).toBeNull();
    expect(percentilesOf([])).toBeNull();
  });
});

describe("toAppTraffic", () => {
  const window = fleetWindow(new Date("2026-12-31T15:07:00Z"), "Europe/Paris");

  it("gives 48 volumes, 48 band entries and 24 hours", () => {
    const traffic = toAppTraffic(
      window,
      [
        { slot: 0, quarter: 0, durationMs: 20, bin: 17, calls: 2 },
        { slot: 95, quarter: 95, durationMs: null, bin: null, calls: 1438 },
      ],
      window,
    );
    expect(traffic.volume).toHaveLength(48);
    expect(traffic.band).toHaveLength(48);
    expect(traffic).toMatchObject({ calls: 1440, callsPerMinute: 1, dataFrom: "2026-12-30T15:07:00.000Z" });
    expect(traffic.volume[0]).toBe(2);
    expect(traffic.volume[47]).toBe(1438);
    expect(traffic.band[0]?.p95).toBe(20);
    expect(traffic.band[47]).toBeNull();
    // 15:00 UTC is 16:00 in Paris, and 14:45 is 15:45.
    expect(traffic.byHour[16]).toBe(2);
    expect(traffic.byHour[15]).toBe(1438);
  });

  it("answers zeroes, not nulls, for a site without calls", () => {
    const traffic = toAppTraffic(window, [], window);
    expect(traffic).toMatchObject({ calls: 0, callsPerMinute: 0, latency: null });
    expect(traffic.byHour).toEqual(new Array(24).fill(0));
    expect(traffic.quarters).toEqual(new Array(96).fill(0));
    expect(traffic.hists).toEqual(Array.from({ length: 48 }, () => []));
  });

  it("counts the quarters from `from`, two of them to one volume, untimed lines included", () => {
    // `from` is 15:07: a line at 15:20 is in the first 15 minutes, though the clock is in its second quarter.
    const { quarters, volume } = toAppTraffic(
      window,
      [
        { slot: 0, quarter: 0, durationMs: 20, bin: 17, calls: 2 },
        { slot: 0, quarter: 1, durationMs: null, bin: null, calls: 3 },
        { slot: 1, quarter: 1, durationMs: 20, bin: 17, calls: 4 },
        { slot: 2, quarter: 2, durationMs: 20, bin: 17, calls: 5 },
        { slot: 95, quarter: 96, durationMs: 20, bin: 17, calls: 6 },
      ],
      window,
    );
    expect(quarters).toHaveLength(96);
    expect(quarters.slice(0, 4)).toEqual([5, 4, 5, 0]);
    expect(quarters[95]).toBe(6);
    expect(volume).toEqual(volume.map((_, index) => quarters[2 * index] + quarters[2 * index + 1]));
    expect(volume.slice(0, 2)).toEqual([9, 5]);
  });

  it("gives one sparse histogram per half hour, by ascending bin, without the untimed lines", () => {
    const { hists, volume } = toAppTraffic(
      window,
      [
        { slot: 0, quarter: 0, durationMs: 400, bin: 34, calls: 1 },
        { slot: 0, quarter: 0, durationMs: 20, bin: 17, calls: 2 },
        // Another duration of the same bin, in the other quarter of the half hour.
        { slot: 1, quarter: 1, durationMs: 21, bin: 17, calls: 3 },
        { slot: 1, quarter: 1, durationMs: null, bin: null, calls: 7 },
        { slot: 2, quarter: 2, durationMs: null, bin: null, calls: 1 },
      ],
      window,
    );
    expect(hists).toHaveLength(48);
    expect(hists[0]).toEqual([
      [17, 5],
      [34, 1],
    ]);
    expect(volume[0]).toBe(13);
    expect(hists[1]).toEqual([]);
    expect(volume[1]).toBe(1);
  });
});
