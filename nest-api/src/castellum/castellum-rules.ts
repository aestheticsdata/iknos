import { METRIC_WINDOW_MS } from "@alerts/thresholds";
import { SERVICE_STATUS } from "@contracts/castellum";
import { STALE_AFTER_MS } from "@logs/service-rail";

import type { SeriesPoint, ServiceState, TrafficFigures } from "@contracts/castellum";
import type { SignalsResult } from "@metrics/signals.service";
import type {
  AccessCounts,
  AccessSeries,
  LastNews,
  LogSource,
  ReadFile,
  SeriesGrid,
} from "./interfaces/castellum-types";

/** The figures cover the last 10 minutes, like the alert rules on the error rate and the p95. */
export const TRAFFIC_WINDOW_MS = METRIC_WINDOW_MS;

const WINDOW_MINUTES = TRAFFIC_WINDOW_MS / 60_000;

export const NO_FIGURES: TrafficFigures = { requestsPerMinute: null, errorRate: null, p95Ms: null };

/**
 * A current probe decides, pass or fail. Without one, a current scrape says `up`: the service
 * answered it. A scrape that fails says nothing here, since Iknos stores no trace of it: `unknown`.
 */
export function healthOf({ probe, scrapedAt }: LastNews, now: Date): Pick<ServiceState, "status" | "checkedAt"> {
  const isCurrent = (at: Date) => now.getTime() - at.getTime() <= STALE_AFTER_MS;
  const latest = Math.max(probe?.at.getTime() ?? 0, scrapedAt?.getTime() ?? 0);
  const checkedAt = latest === 0 ? null : new Date(latest).toISOString();

  if (probe && isCurrent(probe.at)) return { status: probe.ok ? SERVICE_STATUS.up : SERVICE_STATUS.down, checkedAt };
  if (scrapedAt && isCurrent(scrapedAt)) return { status: SERVICE_STATUS.up, checkedAt };
  return { status: SERVICE_STATUS.unknown, checkedAt };
}

const round = (value: number | null) => (value === null ? null : Math.round(value * 100) / 100);

/** From the app's own counters: requests a second and a percentage there, a minute and a ratio here. */
export function figuresFromSignals({
  throughput,
  errorRate,
  p95,
}: Pick<SignalsResult, "throughput" | "errorRate" | "p95">): TrafficFigures {
  return {
    requestsPerMinute: round(throughput.value === null ? null : throughput.value * 60),
    errorRate: errorRate.value === null ? null : errorRate.value / 100,
    p95Ms: round(p95.value),
  };
}

export const figuresFromAccessLog = ({ requests, errors5xx, p95Ms }: AccessCounts): TrafficFigures => ({
  requestsPerMinute: round(requests / WINDOW_MINUTES),
  errorRate: requests === 0 ? null : errors5xx / requests,
  p95Ms,
});

/**
 * Whether no access line means no request. It does when the site's collector stored something during
 * the window and, for a site with a log of its own, has read that file at least once. Otherwise the
 * silence may be the collector's, or a file nobody can read.
 */
export function isLogRead({ host, logGlob }: LogSource, files: ReadFile[], since: Date): boolean {
  const ofHost = files.filter((file) => file.host === host);
  return (
    ofHost.some((file) => file.updatedAt >= since) &&
    (logGlob === null || ofHost.some((file) => file.filePath === logGlob))
  );
}

/** How many intervals a series read from the access lines has, whatever the period. */
const SERIES_BUCKETS = 48;

export const seriesGrid = (from: Date, to: Date): SeriesGrid => ({
  from,
  bucketMs: Math.ceil((to.getTime() - from.getTime()) / SERIES_BUCKETS),
  buckets: SERIES_BUCKETS,
});

/** The app's own counters, interval by interval, in the units of `figuresFromSignals`. */
export const pointsFromSignals = ({
  throughput,
  errorRate,
  p95,
}: Pick<SignalsResult, "throughput" | "errorRate" | "p95">): SeriesPoint[] =>
  throughput.points.map(({ t, v }, index) => {
    const failed = errorRate.points[index]?.v ?? null;
    return {
      at: t,
      requestsPerMinute: round(v === null ? null : v * 60),
      errorRate: failed === null ? null : failed / 100,
      p95Ms: round(p95.points[index]?.v ?? null),
    };
  });

/**
 * The access lines, interval by interval. One without a line had no request only if the collector was at work, which a
 * health probe of the site proves. Otherwise nobody counted, and the interval is `null`.
 */
export const pointsFromAccessLog = (
  { from, bucketMs, buckets }: SeriesGrid,
  { counts, watched }: AccessSeries,
): SeriesPoint[] =>
  Array.from({ length: buckets }, (_, index) => {
    const count = counts.get(index) ?? (watched.has(index) ? { requests: 0, errors5xx: 0, p95Ms: null } : null);
    return {
      at: new Date(from.getTime() + index * bucketMs).toISOString(),
      requestsPerMinute: count ? round(count.requests / (bucketMs / 60_000)) : null,
      errorRate: count && count.requests > 0 ? count.errors5xx / count.requests : null,
      p95Ms: count?.p95Ms ?? null,
    };
  });
