import { describe, expect, it } from "vitest";
import { reviveRecord } from "./log-relay";

import type { LogRecord } from "@ingest/log-record";

const record: LogRecord = {
  ts: new Date("2026-12-15T16:00:00.123Z"),
  service: "pfa-nest-api",
  level: 30,
  levelName: "info",
  logger: null,
  message: "hello",
  traceId: null,
  httpMethod: null,
  route: null,
  statusCode: null,
  durationMs: null,
  clientIp: null,
  userId: null,
  hostname: "ks-b",
  attrs: { a: 1 },
};

describe("reviveRecord (IKN-122)", () => {
  it("gives back the record a collector published, its date a Date again", () => {
    const revived = reviveRecord(JSON.stringify(record));
    expect(revived).toEqual(record);
    expect(revived?.ts).toBeInstanceOf(Date);
  });

  it("drops what is not a record rather than putting it on the bus", () => {
    expect(reviveRecord("not json")).toBeNull();
    expect(reviveRecord(JSON.stringify({ ...record, ts: "never" }))).toBeNull();
    expect(reviveRecord(JSON.stringify({ ts: record.ts }))).toBeNull();
  });
});
