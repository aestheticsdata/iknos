import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { fleetWindow, healthPaths, MAX_FLEET_APPS, percentilesOf, toAppTraffic, toFleetQuery } from "./fleet-rules";

const ZONE = { timeZone: "Europe/Paris" };
const cell = (durationMs: number | null, calls = 1) => ({ bucket: 0, quarter: 0, durationMs, calls });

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
        { bucket: 0, quarter: 0, durationMs: 20, calls: 2 },
        { bucket: 47, quarter: 95, durationMs: null, calls: 1438 },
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
  });
});
