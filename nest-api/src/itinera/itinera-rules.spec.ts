import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  bucketMsFor,
  errorRateOf,
  fillBuckets,
  logHref,
  openHref,
  siteForHost,
  toOperationQuery,
  toSeenQuery,
  traceHref,
} from "./itinera-rules";

const HOUR = { from: "2026-12-18T10:00:00Z", to: "2026-12-18T11:00:00Z" };

describe("bucketMsFor", () => {
  it("gives an hour thirty 2-minute buckets, and never less than a minute", () => {
    expect(bucketMsFor(60 * 60_000)).toBe(120_000);
    expect(bucketMsFor(5 * 60_000)).toBe(60_000);
    expect(bucketMsFor(24 * 60 * 60_000)).toBe(48 * 60_000);
  });
});

describe("toOperationQuery", () => {
  it("upper-cases the method and keeps a :name template", () => {
    const query = toOperationQuery({ service: "iknos", method: "get", route: "/api/logs/:id", ...HOUR });
    expect(query).toMatchObject({ service: "iknos", method: "GET", route: "/api/logs/:id", bucketMs: 120_000 });
  });

  it("refuses a missing service, a made-up method, a route that is not a path and a window over a day", () => {
    const ok = { service: "iknos", method: "GET", route: "/api/logs", ...HOUR };
    expect(() => toOperationQuery({ ...ok, service: "" })).toThrow(BadRequestException);
    expect(() => toOperationQuery({ ...ok, method: "BREW" })).toThrow(BadRequestException);
    expect(() => toOperationQuery({ ...ok, route: "api/logs" })).toThrow(BadRequestException);
    expect(() => toOperationQuery({ ...ok, route: "/api/logs/{id}" })).toThrow(BadRequestException);
    expect(() => toOperationQuery({ ...ok, route: "/api/x%" })).toThrow(BadRequestException);
    expect(() => toOperationQuery({ ...ok, to: "2026-12-19T11:00:01Z" })).toThrow(BadRequestException);
  });
});

describe("toSeenQuery", () => {
  it("reads the request Itinera made", () => {
    const query = toSeenQuery({
      service: "iknos",
      method: "post",
      path: "/api/ingest",
      status: "202",
      after: "2026-12-18T10:00:00.000Z",
    });
    expect(query).toEqual({
      service: "iknos",
      method: "POST",
      path: "/api/ingest",
      status: 202,
      after: new Date("2026-12-18T10:00:00.000Z"),
    });
  });

  it("refuses a path with a query, a status that is not one and a bad instant", () => {
    const ok = { service: "iknos", method: "GET", path: "/api/logs", status: "200", after: HOUR.from };
    expect(() => toSeenQuery({ ...ok, path: "/api/logs?x=1" })).toThrow(BadRequestException);
    expect(() => toSeenQuery({ ...ok, status: "42" })).toThrow(BadRequestException);
    expect(() => toSeenQuery({ ...ok, status: "" })).toThrow(BadRequestException);
    expect(() => toSeenQuery({ ...ok, after: "yesterday" })).toThrow(BadRequestException);
  });
});

describe("fillBuckets", () => {
  it("returns every interval of the window, quiet ones as zeroes", () => {
    const query = toOperationQuery({ service: "iknos", method: "GET", route: "/api/logs", ...HOUR });
    const buckets = fillBuckets(query, [{ bucket: 1, requests: 10, errors5xx: 2 }], new Map([[1, 180]]));

    expect(buckets).toHaveLength(30);
    expect(buckets[0]).toEqual({ at: "2026-12-18T10:00:00.000Z", requests: 0, errors5xx: 0, p95Ms: null });
    expect(buckets[1]).toEqual({ at: "2026-12-18T10:02:00.000Z", requests: 10, errors5xx: 2, p95Ms: 180 });
  });
});

describe("errorRateOf", () => {
  it("is a percentage, and null with nothing to divide by", () => {
    expect(errorRateOf(1, 200)).toBe(0.5);
    expect(errorRateOf(0, 0)).toBeNull();
  });
});

describe("hrefs", () => {
  it("narrows the log view to the line's second, path and status", () => {
    const href = logHref("iknos", { ts: new Date("2026-12-18T10:03:21.000Z"), route: "/api/logs/42", status: 500 });
    const params = new URL(href, "https://iknos.example").searchParams;
    expect(href.startsWith("/logs?")).toBe(true);
    expect(Object.fromEntries(params)).toEqual({
      service: "iknos",
      route: "/api/logs/42",
      status: "500",
      range: "1h",
      from: "2026-12-18T10:03:21.000Z",
      to: "2026-12-18T10:03:22.000Z",
    });
  });

  it("opens a trace only when there is one, and the route as a template", () => {
    expect(traceHref(null)).toBeNull();
    expect(traceHref("abc")).toBe("/logs?range=24h&trace=abc");
    expect(openHref("iknos", "/api/logs/:id")).toBe("/logs?service=iknos&route=%2Fapi%2Flogs%2F%3Aid&range=1h");
  });
});

describe("siteForHost", () => {
  const rows = [
    { name: "iknos-front", logGlob: "/var/log/nginx/iknos.access.log", hosts: null },
    { name: "pfa-front", logGlob: null, hosts: "pfa.1991computer.com www.pfa.1991computer.com" },
    { name: "zeus-api", logGlob: null, hosts: null },
  ];

  it("finds the site whose hosts list the domain, whatever its case or port", () => {
    expect(siteForHost(rows, "PFA.1991computer.com:443")).toBe("pfa-front");
    expect(siteForHost(rows, "www.pfa.1991computer.com")).toBe("pfa-front");
  });

  it("falls back on the site whose own log is named after the domain's first label", () => {
    expect(siteForHost(rows, "iknos.1991computer.com")).toBe("iknos-front");
  });

  it("answers null when no site claims the domain", () => {
    expect(siteForHost(rows, "zeus.1991computer.com")).toBeNull();
  });
});
