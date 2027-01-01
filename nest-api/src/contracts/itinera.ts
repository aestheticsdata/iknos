/**
 * What Itinera reads: one operation of one site and the line one console request left (IKN-124), and
 * one operation's traffic as latency histograms (IKN-160), and 24 hours of every app's (IKN-161, IKN-164).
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

/**
 * The latency bins every histogram of this contract shares (IKN-160): `LATENCY_BINS` bins spaced
 * logarithmically from 1 ms to `LATENCY_MAX_MS`. Edge `i` is `exp(i / 64 × ln 60000)`, `i` from 0 to 64,
 * and bin `i` holds `edge(i) <= duration < edge(i + 1)`. Shorter goes in the first bin, longer in the
 * last. Itinera's charts restate the same edges (`EDGES`): changing one side alone makes every
 * percentile wrong without an error.
 */
export const LATENCY_BINS = 64;
export const LATENCY_MAX_MS = 60_000;

/** One bin that holds calls: `[bin, calls]`. */
export type LatencyBin = [bin: number, calls: number];

/** One interval of an operation's traffic. Every interval of the window is present, quiet ones as zeroes. */
export type TrafficBucket = {
  /** Start of the interval, ISO-8601. The first one starts at `from`. */
  start: string;
  calls: number;
  errors5xx: number;
  /**
   * The bins that hold calls, by ascending bin; the bins left out are empty. Merge intervals by adding
   * bins, then read a percentile: percentiles are never averaged. A line without a duration counts in
   * `calls` and is in no bin, so the bins can add up to less than `calls`.
   */
  hist: LatencyBin[];
};

export type OperationTraffic = {
  service: string;
  method: string;
  /** The template as asked, `/api/logs/:id`. */
  route: string;
  from: string;
  to: string;
  bucketMs: number;
  timeZone: string;
  /**
   * From when Iknos has lines of this site inside the window: `from` itself when they go back that
   * far, later when the retention has dropped the start of the window or the site is newer, `null` when
   * it has none. An interval before this instant is a zero for want of data, not a quiet one.
   */
  dataFrom: string | null;
  calls: number;
  errors5xx: number;
  buckets: TrafficBucket[];
  /** Calls per status code, `{ "200": 1200, "404": 3 }`. Only the codes that were answered. */
  status: Record<string, number>;
  /**
   * 24 figures, midnight first: the average number of calls during that hour of the day in `timeZone`.
   * Only the time with data counts, so 7 days kept out of 30 are averaged over 7. `null` for an hour
   * the data does not reach, which a window of a day or more only has when `dataFrom` is recent.
   */
  byHour: (number | null)[];
  /** The last five 5xx lines of the window. */
  errors: OperationError[];
  /** The console's log view on this service and route over the last hour. Relative to Iknos's site. */
  openHref: string;
};

/** The fleet's intervals: 48 half hours. */
export const FLEET_BUCKETS = 48;

/** The same 24 hours by 15 minutes: two to an interval. */
export const FLEET_QUARTERS = 2 * FLEET_BUCKETS;

/** Nearest-rank percentiles of the timed lines, in milliseconds: durations that were measured, not estimates. */
export type LatencyPercentiles = { p10: number; p25: number; p50: number; p75: number; p90: number; p95: number };

/**
 * One app's calls to its API over the window (IKN-161).
 *
 * Read from nginx, which logs the whole site, so only the lines under the app's own path count: its
 * pages and images do not. `/health`, `/api/health` and `<path>/health` are left out, paths under them
 * included: probes would make up most of a small app's calls.
 */
export type FleetAppTraffic = {
  /** As `OperationTraffic.dataFrom`: `null` when Iknos has no line of the site in the window. */
  dataFrom: string | null;
  calls: number;
  /** Over the whole window. */
  callsPerMinute: number;
  /** Over the whole window, `null` when no call was timed. */
  latency: LatencyPercentiles | null;
  /** Calls per interval: `FLEET_BUCKETS` figures, the first interval starting at the answer's `from`. */
  volume: number[];
  /**
   * Calls per 15 minutes: `FLEET_QUARTERS` figures counted from the answer's `from`, not from the clock's
   * quarters. `quarters[2i] + quarters[2i + 1]` is `volume[i]`; lines without a duration count (IKN-164).
   */
  quarters: number[];
  /** The latency band: one entry per interval, as `volume`. `null` where no call was timed. */
  band: (LatencyPercentiles | null)[];
  /**
   * One latency histogram per interval, as `volume`, each as `TrafficBucket.hist`: the bins that hold calls
   * by ascending bin, `[]` for an interval with none. A line without a duration is in no bin, so an
   * interval's bins can add up to less than its `volume` (IKN-164).
   */
  hists: LatencyBin[][];
  /** 24 figures, midnight first, as `OperationTraffic.byHour`. */
  byHour: (number | null)[];
};

export type FleetApp = {
  /** As asked, so the caller finds its app again. The apps answer in the order they were asked for. */
  host: string;
  path: string;
  /** The site's name in Iknos's registry, `null` when no site serves this host. */
  service: string | null;
  /** `null` for a host Iknos does not know. The other apps answer all the same. */
  traffic: FleetAppTraffic | null;
};

/** The last 24 hours of every app asked for (IKN-161). */
export type FleetTraffic = {
  from: string;
  /** The end of the period: the last whole minute when Iknos answered. */
  to: string;
  bucketMs: number;
  timeZone: string;
  apps: FleetApp[];
};
