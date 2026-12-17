import { describe, expect, it } from "vitest";
import { decodeRecord, encodeRecord } from "./record-codec";

import type { LogRecord } from "@ingest/log-record";

const record: LogRecord = {
  ts: new Date("2026-12-17T11:00:00.123Z"),
  service: "pfa-nest-api",
  level: 50,
  levelName: "error",
  logger: "http",
  message: "boom — é",
  traceId: null,
  httpMethod: "GET",
  route: "/api/x",
  statusCode: 500,
  durationMs: 12,
  clientIp: "1.2.3.4",
  userId: null,
  hostname: "ks-b",
  attrs: { a: 1 },
  degraded: true,
};

describe("record codec", () => {
  it("round-trips a record, ts to the millisecond", () => {
    expect(decodeRecord(encodeRecord(record))).toEqual(record);
  });

  it("refuses what is not a record, so it can go to the dead-letter topic", () => {
    expect(decodeRecord("not json")).toBeNull();
    expect(decodeRecord("null")).toBeNull();
    expect(decodeRecord(JSON.stringify({ ...record, ts: "never" }))).toBeNull();
    expect(decodeRecord(JSON.stringify({ ...record, service: 1 }))).toBeNull();
  });
});
