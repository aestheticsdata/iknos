/**
 * What Itinera reads (IKN-124): one operation of one site, and the line one console request left.
 *
 * Read from the nginx access lines only, like `/api/sli`. nginx sees every request, including the
 * 502 it wrote itself while the app was down, and every site has these lines, whether or not its
 * app exposes `/metrics`.
 *
 * Itinera is a separate repository with no shared package. It restates these shapes in zod; this
 * file is the authoritative copy.
 */

/** One interval of the operation. Every interval of the window is present, quiet ones as zeroes. */
export type OperationBucket = {
  /** Start of the interval, ISO-8601. */
  at: string;
  requests: number;
  errors5xx: number;
  /** Nearest-rank p95 of the timed lines in the interval, `null` when none was timed. */
  p95Ms: number | null;
};

/** One 5xx line, newest first. */
export type OperationError = {
  id: string;
  ts: string;
  status: number;
  /** The path as it was asked for, `/api/logs/42`, never the template. */
  path: string;
  durationMs: number | null;
  message: string;
  traceId: string | null;
  /** The console's log view narrowed to this line's second, path and status. Relative to Iknos's site. */
  logHref: string;
  /** The console's trace view, when the line carries a trace id. */
  traceHref: string | null;
};

export type OperationStats = {
  service: string;
  method: string;
  /** The template as asked, `/api/logs/:id`. */
  route: string;
  from: string;
  to: string;
  bucketMs: number;
  requests: number;
  errors5xx: number;
  /** Requests per minute over the whole window. */
  perMinute: number;
  /** Percent, 0–100. `null` with no request to divide by. */
  errorRate: number | null;
  p95Ms: number | null;
  buckets: OperationBucket[];
  /** The last five 5xx lines of the window. */
  errors: OperationError[];
  /** The console's log view on this service and route over the last hour. Relative to Iknos's site. */
  openHref: string;
};

/** The access line a request left, as Itinera's "seen by Iknos" strip shows it. */
export type SeenLine = {
  id: string;
  ts: string;
  status: number;
  durationMs: number | null;
  message: string;
  clientIp: string | null;
  logHref: string;
};

export type SeenAnswer = {
  /** `null` until the collector has stored the line. Itinera polls. */
  line: SeenLine | null;
};
