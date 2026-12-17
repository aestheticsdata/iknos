import { describe, expect, it } from "vitest";
import { toRow } from "./log-row";

import type { LogRecord } from "./log-record";

const base: LogRecord = {
  ts: new Date("2026-12-17T12:00:00Z"),
  service: "s",
  level: 30,
  levelName: "info",
  logger: null,
  message: "m",
  traceId: null,
  httpMethod: null,
  route: null,
  statusCode: null,
  durationMs: null,
  clientIp: null,
  userId: null,
  hostname: null,
  attrs: null,
  degraded: true,
};

describe("toRow", () => {
  it("clamps every column to what MySQL holds, so one hostile line cannot poison a batch", () => {
    const row = toRow({
      ...base,
      service: "x".repeat(100),
      message: "é".repeat(40_000),
      route: "/".repeat(300),
      statusCode: 70_000,
      durationMs: -1,
    });
    expect(row.service).toHaveLength(64);
    expect(Buffer.byteLength(row.message)).toBeLessThanOrEqual(60_000);
    expect(row.message.endsWith("�")).toBe(false);
    expect(row.route).toHaveLength(255);
    expect(row.statusCode).toBeNull();
    expect(row.durationMs).toBeNull();
  });

  it("maps columns only: `degraded` is about the reading, not a column", () => {
    expect(Object.keys(toRow(base))).not.toContain("degraded");
    expect(toRow(base).attrs).toBeUndefined();
  });
});
