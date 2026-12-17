/**
 * The writer consumer's retry policy (IKN-117): which failure waits, and for how long.
 *
 * **Transient** is a failure of the path, not of the record: MySQL unreachable, the pool exhausted,
 * the connection dropped mid-batch, the broker not acking the DLQ. Retrying it is always right and
 * dead-lettering it would be a loss in all but name, so the batch is fetched again, after a pause
 * that doubles up to a ceiling. The offset is not committed meanwhile.
 *
 * **Anything else** might be a record MySQL refuses. It is retried a few times like the rest — a
 * deadlock or a lock wait looks like that too, and passes — and only then is the batch taken apart
 * to find the record at fault (see `WriterLoop`).
 *
 * The list is of what is known to be transient, rather than of what is known to be poison, on
 * purpose: an error nobody foresaw ends up retried and, after the attempts, split. It never ends up
 * dead-lettered straight away.
 */

/** Prisma's connection-level codes: cannot reach, timed out, closed, pool exhausted. */
const TRANSIENT_PRISMA_CODES = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

/** Node's and the MariaDB driver's codes for a socket that is not there, or no longer. */
const TRANSIENT_SOCKET_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "EHOSTUNREACH",
  "ER_GET_CONNECTION_TIMEOUT",
  "ER_CONNECTION_TIMEOUT",
  "ER_SOCKET_UNEXPECTED_CLOSE",
  "ER_CLOSING_POOL",
  "PROTOCOL_CONNECTION_LOST",
]);

/** The driver adapter's kinds for the same thing, as Prisma 7 reports them. */
const TRANSIENT_ADAPTER_KINDS = new Set(["TooManyConnections", "SocketTimeout", "ConnectionClosed"]);

/** What an error says about itself, through Prisma's and the driver's wrappers. */
const codesOf = (err: unknown, depth = 0): string[] => {
  if (typeof err !== "object" || err === null || depth > 4) return [];
  const e = err as { code?: unknown; kind?: unknown; cause?: unknown; meta?: { driverAdapterError?: unknown } };
  const own = [e.code, e.kind].filter((value): value is string => typeof value === "string");
  return [...own, ...codesOf(e.cause, depth + 1), ...codesOf(e.meta?.driverAdapterError, depth + 1)];
};

/** Messages that say "connection" without a code: what librdkafka and the pool throw as plain Errors. */
const TRANSIENT_MESSAGE =
  /can't reach database|connection (refused|reset|closed|lost)|pool timeout|timed out|broker|ECONNREFUSED/i;

export function isTransientError(err: unknown): boolean {
  const codes = codesOf(err);
  if (codes.some((code) => TRANSIENT_PRISMA_CODES.has(code) || TRANSIENT_SOCKET_CODES.has(code))) return true;
  if (codes.some((code) => TRANSIENT_ADAPTER_KINDS.has(code))) return true;
  return err instanceof Error && TRANSIENT_MESSAGE.test(err.message);
}

/** A failed batch is retried this many times as a whole before it is taken apart. */
export const MAX_BATCH_ATTEMPTS = 3;

const FIRST_RETRY_MS = 1_000;
/** Thirty seconds: MySQL coming back is noticed within half a minute, and a long outage costs nothing. */
const MAX_RETRY_MS = 30_000;

/** 1 s, 2 s, 4 s … up to 30 s, after the n-th failure in a row (n ≥ 1). */
export function retryDelayMs(failuresInARow: number): number {
  const exponent = Math.max(0, failuresInARow - 1);
  return Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.min(exponent, 16));
}
