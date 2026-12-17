import type { AlertPage, IssuePage, LogPage, LogRow } from "@contracts/index";
import type { ExampleSchema } from "./interfaces/openapiTypes";

/**
 * Response examples for the main reads (IKN-120), each typed with its contract so that a field added
 * to `LogRow`, `IssueRow` or `AlertRow` and forgotten here fails `tsc`. The schemas in the OpenAPI
 * document are read off these (`schemaFromExample`).
 */

const LOG_ROW: LogRow = {
  id: "48213377",
  ts: "2026-12-17T13:41:14.713Z",
  service: "pfa-nest-api",
  level: 50,
  levelName: "error",
  message: "TypeError: Cannot read properties of undefined (reading 'id')",
  traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
  httpMethod: "GET",
  route: "/api/transactions",
  statusCode: 500,
  durationMs: 12.4,
  clientIp: "203.0.113.7",
};

export const LOG_ROW_SCHEMA: ExampleSchema<LogRow> = {
  example: LOG_ROW,
  nullable: ["traceId", "httpMethod", "route", "statusCode", "durationMs", "clientIp"],
};

export const LOG_PAGE_SCHEMA: ExampleSchema<LogPage> = {
  example: { rows: [LOG_ROW], nextCursor: "MjAyNi0xMi0xN1QxMzo0MToxNC43MTNafDQ4MjEzMzc3", meta: { tookMs: 4 } },
  nullable: ["nextCursor"],
};

export const ISSUE_PAGE_SCHEMA: ExampleSchema<IssuePage> = {
  example: {
    rows: [
      {
        fingerprint: "95af3580564d954b",
        service: "pfa-nest-api",
        type: "TypeError",
        message: "Cannot read properties of undefined (reading 'id')",
        culprit: "findUser (dist/users/users.service.js:42:17)",
        level: 50,
        levelName: "error",
        status: "unresolved",
        regression: false,
        firstSeen: "2026-12-16T08:02:11.000Z",
        lastSeen: "2026-12-17T13:41:14.713Z",
        eventCount: 37,
        firstRelease: "3f1c2ab",
        lastRelease: "9d04e7c",
        spark: [0, 2, 5, 1, 0, 3],
      },
    ],
    nextCursor: null,
    spark: { from: "2026-12-15T14:00:00.000Z", to: "2026-12-17T14:00:00.000Z", bucketMs: 3_600_000 },
    meta: { tookMs: 9 },
  },
  nullable: ["nextCursor"],
};

export const ALERT_PAGE_SCHEMA: ExampleSchema<AlertPage> = {
  example: {
    rows: [
      {
        id: 412,
        ruleKey: "latency_p95",
        service: "pfa-nest-api",
        severity: "warning",
        title: "p95 latency above 800 ms",
        expr: "p95(http_request_duration_seconds) > 0.8 for 5m",
        threshold: 800,
        unit: "ms",
        value: 1240,
        state: "firing",
        openedAt: "2026-12-17T13:30:00.000Z",
        firedAt: "2026-12-17T13:35:00.000Z",
        resolvedAt: null,
        ackedAt: null,
        silencedUntil: null,
        occurrences: 3,
        lastSeenAt: "2026-12-17T13:41:00.000Z",
      },
    ],
    nextCursor: null,
    evalIntervalMs: 60_000,
    meta: { tookMs: 3 },
  },
  nullable: ["nextCursor"],
};
