import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { averageByHour, QUARTER_MS, quarterStart, toTraffic, toTrafficQuery, trafficCoverage } from "./traffic-rules";

const DAY = { from: "2026-12-17T10:07:00Z", to: "2026-12-18T10:07:00Z" };
const INPUT = {
  service: "iknos-front",
  method: "get",
  route: "/api/logs/:id",
  bucketMs: "900000",
  timeZone: "Europe/Paris",
  ...DAY,
};
const HOUR_MS = 3_600_000;

/** One call in every quarter of the window. */
const steady = (from: string, to: string) => {
  const origin = quarterStart(new Date(from));
  const quarters = (new Date(to).getTime() - origin.getTime()) / QUARTER_MS;
  return {
    origin,
    calls: new Map(Array.from({ length: quarters }, (_, index) => [index, 1] as const)),
    coverage: { from: new Date(from), to: new Date(to) },
  };
};

describe("toTrafficQuery", () => {
  it("takes the three periods Itinera asks for", () => {
    const to = "2026-12-31T00:00:00Z";
    expect(toTrafficQuery(INPUT)).toMatchObject({ method: "GET", bucketMs: 900_000, timeZone: "Europe/Paris" });
    expect(() =>
      toTrafficQuery({ ...INPUT, from: "2026-12-24T00:00:00Z", to, bucketMs: String(2 * HOUR_MS) }),
    ).not.toThrow();
    expect(() =>
      toTrafficQuery({ ...INPUT, from: "2026-12-01T00:00:00Z", to, bucketMs: String(6 * HOUR_MS) }),
    ).not.toThrow();
  });

  it("refuses a window over 31 days, an interval that is not whole minutes or too fine, and an unknown zone", () => {
    expect(() => toTrafficQuery({ ...INPUT, from: "2026-11-01T00:00:00Z" })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, bucketMs: undefined })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, bucketMs: "90500" })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, bucketMs: "0" })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, bucketMs: "60000" })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, timeZone: undefined })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, timeZone: "Mars/Olympus" })).toThrow(BadRequestException);
    expect(() => toTrafficQuery({ ...INPUT, route: "/api/{id}" })).toThrow(BadRequestException);
  });
});

describe("trafficCoverage", () => {
  const window = { from: new Date(DAY.from), to: new Date(DAY.to) };
  const later = new Date("2026-12-20T00:00:00Z");

  it("starts at the window when the lines go back that far, at the first line otherwise", () => {
    expect(trafficCoverage(window, new Date("2026-12-10T00:00:00Z"), later)).toEqual(window);
    const first = new Date("2026-12-18T00:00:00Z");
    expect(trafficCoverage(window, first, later)).toEqual({ from: first, to: window.to });
  });

  it("stops at now, and is null without a line in the window", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    expect(trafficCoverage(window, new Date("2026-12-10T00:00:00Z"), now)?.to).toEqual(now);
    expect(trafficCoverage(window, null, later)).toBeNull();
    expect(trafficCoverage(window, later, later)).toBeNull();
  });
});

describe("averageByHour", () => {
  it("averages a steady four calls an hour to four everywhere, across both changes of the hour", () => {
    const spring = averageByHour(steady("2026-03-28T00:00:00Z", "2026-03-31T00:00:00Z"), "Europe/Paris");
    const autumn = averageByHour(steady("2026-10-24T00:00:00Z", "2026-10-27T00:00:00Z"), "Europe/Paris");
    expect(spring).toEqual(new Array(24).fill(4));
    expect(autumn).toEqual(new Array(24).fill(4));
  });

  it("files a call under the caller's hour, half-hour zones included", () => {
    const window = steady("2026-12-17T00:00:00Z", "2026-12-18T00:00:00Z");
    const at = (iso: string) => ({
      ...window,
      calls: new Map([[(new Date(iso).getTime() - window.origin.getTime()) / QUARTER_MS, 6]]),
    });
    expect(averageByHour(at("2026-12-17T10:00:00Z"), "Europe/Paris")[11]).toBe(6);
    expect(averageByHour(at("2026-12-17T10:30:00Z"), "Asia/Kolkata")[16]).toBe(6);
    expect(averageByHour(at("2026-12-17T10:15:00Z"), "Asia/Kolkata")[15]).toBe(6);
  });

  it("answers null for the hours without data", () => {
    const hours = averageByHour(steady("2026-12-17T10:00:00Z", "2026-12-17T12:00:00Z"), "UTC");
    expect(hours[10]).toBe(4);
    expect(hours[12]).toBeNull();
    expect(averageByHour({ origin: new Date(0), calls: new Map(), coverage: null }, "UTC")).toEqual(
      new Array(24).fill(null),
    );
  });
});

describe("toTraffic", () => {
  const query = toTrafficQuery(INPUT);
  const coverage = { from: query.from, to: query.to };

  it("fills every interval and merges the cells of one into a sparse histogram", () => {
    const traffic = toTraffic({
      query,
      coverage,
      errors: [],
      cells: [
        { bucket: 1, quarter: 2, status: 200, bin: 30, calls: 4 },
        { bucket: 1, quarter: 1, status: 200, bin: 30, calls: 1 },
        { bucket: 1, quarter: 1, status: 502, bin: 12, calls: 2 },
        { bucket: 1, quarter: 1, status: 200, bin: null, calls: 3 },
      ],
    });

    expect(traffic.buckets).toHaveLength(96);
    expect(traffic.buckets[0]).toEqual({ start: "2026-12-17T10:07:00.000Z", calls: 0, errors5xx: 0, hist: [] });
    expect(traffic.buckets[1]).toEqual({
      start: "2026-12-17T10:22:00.000Z",
      calls: 10,
      errors5xx: 2,
      hist: [
        [12, 2],
        [30, 5],
      ],
    });
    expect(traffic).toMatchObject({
      calls: 10,
      errors5xx: 2,
      status: { "200": 8, "502": 2 },
      dataFrom: DAY.from.replace("Z", ".000Z"),
    });
  });

  it("says there is no data rather than a quiet window", () => {
    const traffic = toTraffic({ query, coverage: null, errors: [], cells: [] });
    expect(traffic.dataFrom).toBeNull();
    expect(traffic.byHour).toEqual(new Array(24).fill(null));
  });
});
