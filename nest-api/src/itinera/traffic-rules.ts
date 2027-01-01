import { parseWindow } from "@logs/log-query";
import { BadRequestException } from "@nestjs/common";
import { openHref, requireOperation } from "./itinera-rules";

import type { LatencyBin, OperationError, OperationTraffic, TrafficBucket } from "@contracts/itinera";
import type {
  BinnedCalls,
  Coverage,
  QuarterCalls,
  TrafficCell,
  TrafficQuery,
  TrafficQueryInput,
} from "./interfaces/itinera-types";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Every time zone's offset is a multiple of a quarter of an hour, so a quarter lies in one local hour. */
export const QUARTER_MS = 15 * MINUTE_MS;

/** Itinera's longest period is 30 days; the day more is room for a window rounded to its intervals. */
export const MAX_TRAFFIC_SPAN_MS = 31 * 24 * HOUR_MS;

/** The three periods draw 84 to 120 intervals. The bound keeps a mistyped `bucketMs` from answering a book. */
export const MAX_TRAFFIC_BUCKETS = 500;

const HOURS = 24;

export const quarterStart = (at: Date): Date => new Date(Math.floor(at.getTime() / QUARTER_MS) * QUARTER_MS);

/** A zone `Intl` knows. Refused rather than read as UTC: hours off by two look just as plausible. */
export function requireTimeZone(timeZone: string | undefined): string {
  if (!timeZone) throw new BadRequestException("'timeZone' is required, such as Europe/Paris");
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
  } catch {
    throw new BadRequestException("'timeZone' must be an IANA time zone such as Europe/Paris");
  }
  return timeZone;
}

export function toTrafficQuery(input: TrafficQueryInput): TrafficQuery {
  const operation = requireOperation(input);
  const timeZone = requireTimeZone(input.timeZone);
  const { from, to } = parseWindow(input);
  const span = to.getTime() - from.getTime();
  if (span > MAX_TRAFFIC_SPAN_MS) throw new BadRequestException("the window must be at most 31 days");

  const bucketMs = Number(input.bucketMs);
  if (!Number.isInteger(bucketMs) || bucketMs < MINUTE_MS || bucketMs % MINUTE_MS !== 0) {
    throw new BadRequestException("'bucketMs' must be a whole number of minutes, in milliseconds");
  }
  if (span / bucketMs > MAX_TRAFFIC_BUCKETS) {
    throw new BadRequestException(`the window must hold at most ${MAX_TRAFFIC_BUCKETS} intervals of 'bucketMs'`);
  }

  return { ...operation, from, to, bucketMs, timeZone };
}

/**
 * The part of the window Iknos can speak for: from the site's first line still kept, to now. `null`
 * when the two do not meet.
 */
export function trafficCoverage(window: Coverage, firstLine: Date | null, now: Date): Coverage | null {
  if (firstLine === null) return null;
  const from = firstLine > window.from ? firstLine : window.from;
  const to = now < window.to ? now : window.to;
  return from < to ? { from, to } : null;
}

/**
 * The average number of calls at each hour of the day in `timeZone`: the hour's calls over the hours
 * of data it has. Counting covered time and not days is what makes a day of 23 or 25 hours, a window
 * that starts mid-hour and a retention shorter than the window all come out right.
 */
export function averageByHour({ origin, calls, coverage }: QuarterCalls, timeZone: string): (number | null)[] {
  const totals = new Array<number>(HOURS).fill(0);
  const covered = new Array<number>(HOURS).fill(0);
  if (coverage !== null) {
    const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone });
    const first = Math.floor((coverage.from.getTime() - origin.getTime()) / QUARTER_MS);
    const end = (coverage.to.getTime() - origin.getTime()) / QUARTER_MS;
    for (let quarter = first; quarter < end; quarter += 1) {
      const start = origin.getTime() + quarter * QUARTER_MS;
      const hour = Number(format.format(start));
      const from = Math.max(start, coverage.from.getTime());
      const to = Math.min(start + QUARTER_MS, coverage.to.getTime());
      totals[hour] += calls.get(quarter) ?? 0;
      covered[hour] += to - from;
    }
  }
  return totals.map((total, hour) => (covered[hour] === 0 ? null : total / (covered[hour] / HOUR_MS)));
}

const add = <K>(counts: Map<K, number>, key: K, calls: number) => counts.set(key, (counts.get(key) ?? 0) + calls);

/** The bins that hold calls, by ascending bin. Lines without a duration are in none. */
export function histogramOf(cells: BinnedCalls[]): LatencyBin[] {
  const bins = new Map<number, number>();
  for (const { bin, calls } of cells) if (bin !== null) add(bins, bin, calls);
  return [...bins].sort(([a], [b]) => a - b);
}

function toBucket(cells: TrafficCell[], start: Date): TrafficBucket {
  return {
    start: start.toISOString(),
    calls: sumCalls(cells),
    errors5xx: sumCalls(cells.filter((cell) => cell.status >= 500)),
    hist: histogramOf(cells),
  };
}

const sumCalls = (cells: TrafficCell[]) => cells.reduce((sum, cell) => sum + cell.calls, 0);

type TrafficParts = {
  query: TrafficQuery;
  cells: TrafficCell[];
  coverage: Coverage | null;
  errors: OperationError[];
};

/** The answer, out of the one grouped read of the operation's lines. */
export function toTraffic({ query, cells, coverage, errors }: TrafficParts): OperationTraffic {
  const byBucket = new Map<number, TrafficCell[]>();
  const status = new Map<number, number>();
  const quarters = new Map<number, number>();
  for (const cell of cells) {
    byBucket.set(cell.bucket, [...(byBucket.get(cell.bucket) ?? []), cell]);
    add(status, cell.status, cell.calls);
    add(quarters, cell.quarter, cell.calls);
  }
  const total = Math.ceil((query.to.getTime() - query.from.getTime()) / query.bucketMs);

  return {
    service: query.service,
    method: query.method,
    route: query.route,
    from: query.from.toISOString(),
    to: query.to.toISOString(),
    bucketMs: query.bucketMs,
    timeZone: query.timeZone,
    dataFrom: coverage?.from.toISOString() ?? null,
    calls: sumCalls(cells),
    errors5xx: sumCalls(cells.filter((cell) => cell.status >= 500)),
    buckets: Array.from({ length: total }, (_, index) =>
      toBucket(byBucket.get(index) ?? [], new Date(query.from.getTime() + index * query.bucketMs)),
    ),
    status: Object.fromEntries(status),
    byHour: averageByHour({ origin: quarterStart(query.from), calls: quarters, coverage }, query.timeZone),
    errors,
    openHref: openHref(query.service, query.route),
  };
}
