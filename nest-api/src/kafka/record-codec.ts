import type { LogRecord } from "@ingest/log-record";

/**
 * A `LogRecord` to and from a message value (ADR 0001 §4). JSON, with `ts` as an ISO string. The
 * record is parsed once, where the line was read, and `ts` is fixed then: the parser stamps
 * `new Date()` on a line that carries no time, and a consumer that parsed again on each redelivery
 * would stamp a different `ts` each time, so the same record would no longer meet itself in
 * `UNIQUE (event_id, ts)`.
 *
 * `degraded` travels too: the writer consumer counts it, as the direct writer does (IKN-24).
 */
export function encodeRecord(record: LogRecord): string {
  return JSON.stringify(record);
}

/** `null` for a value that is not a record: the consumer routes those to the dead-letter topic. */
export function decodeRecord(value: string): LogRecord | null {
  try {
    const raw = JSON.parse(value) as Partial<LogRecord> & { ts?: unknown };
    if (raw === null || typeof raw !== "object") return null;
    if (typeof raw.service !== "string" || typeof raw.message !== "string" || typeof raw.ts !== "string") return null;
    if (typeof raw.level !== "number" || typeof raw.levelName !== "string") return null;
    const ts = new Date(raw.ts);
    if (Number.isNaN(+ts)) return null;
    return { ...(raw as LogRecord), ts };
  } catch {
    return null;
  }
}
