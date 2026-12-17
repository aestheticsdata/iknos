import type { LogRecord } from "./log-record";

/**
 * A `LogRecord` as a `log_entry` row, shared by the direct writer and the Kafka writer consumer
 * (IKN-116): one mapping and one set of column bounds, so the two paths cannot store the same line
 * differently.
 */

/**
 * Column bounds, enforced at the writing edge.
 *
 * The parser caps a line at 1 MB, but TEXT holds 64 KB and the VARCHARs much less — and MySQL in
 * strict mode fails the whole INSERT on overflow. An unclamped hostile line would poison its
 * batch: the transaction fails, the chunk is retried, and one malformed line in one app becomes a
 * permanent ingestion outage for all of them. Clamped, the only failures left are connectivity,
 * which are exactly the ones safe to retry.
 */
const MAX_MESSAGE_BYTES = 60_000;

const clamp = (value: string | null, max: number): string | null =>
  value !== null && value.length > max ? value.slice(0, max) : value;

function clampMessage(message: string): string {
  if (Buffer.byteLength(message) <= MAX_MESSAGE_BYTES) return message;
  // Cut on bytes, then drop the replacement char a mid-codepoint cut leaves behind.
  return Buffer.from(message).subarray(0, MAX_MESSAGE_BYTES).toString("utf8").replace(/�+$/, "");
}

/** SMALLINT bounds. A "status code" outside them was never a status code. */
const inSmallInt = (value: number | null): number | null =>
  value !== null && value >= -32_768 && value <= 32_767 ? value : null;

const INT32_MAX = 2_147_483_647;

export function toRow(r: LogRecord) {
  return {
    ts: r.ts,
    service: clamp(r.service, 64) as string,
    level: r.level,
    levelName: clamp(r.levelName, 16) as string,
    logger: clamp(r.logger, 128),
    message: clampMessage(r.message),
    traceId: clamp(r.traceId, 64),
    httpMethod: clamp(r.httpMethod, 10),
    route: clamp(r.route, 255),
    statusCode: inSmallInt(r.statusCode),
    durationMs: r.durationMs !== null && r.durationMs >= 0 && r.durationMs <= INT32_MAX ? r.durationMs : null,
    clientIp: clamp(r.clientIp, 45),
    userId: clamp(r.userId, 64),
    hostname: clamp(r.hostname, 128),
    attrs: r.attrs === null ? undefined : (r.attrs as object),
  };
}
