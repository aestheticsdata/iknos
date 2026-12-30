/**
 * `GET /api/castellum/services` (IKN-154): the health and the traffic of every service of the
 * registry, for Castellum's map of the owner's real apps.
 *
 * **A figure Iknos does not have is `null`, never 0**, and a service it cannot judge is `unknown`,
 * never `down`. No host, port, path, log line or address is in the answer.
 *
 * Castellum is a separate repository with no shared package; it restates this shape. This file is
 * the authoritative copy.
 */
export const SERVICE_STATUS = {
  /** The last check is under 90 s old, and the service answered it. */
  up: "up",
  /** The last health probe is under 90 s old, and it failed: no answer, or not a 2xx. */
  down: "down",
  /** No check under 90 s old: nothing checks this service, its scrape fails, or the collector stopped. */
  unknown: "unknown",
} as const;
export type ServiceStatus = (typeof SERVICE_STATUS)[keyof typeof SERVICE_STATUS];

/** The last 10 minutes of a service's requests. */
export type TrafficFigures = {
  /** 0 only when the requests were counted and there were none. */
  requestsPerMinute: number | null;
  /** The share of 5xx answers, 0 to 1. `null` without a request to divide by. */
  errorRate: number | null;
  /** `null` when no request was timed. */
  p95Ms: number | null;
};

export type ServiceState = TrafficFigures & {
  /** The registry's name. */
  name: string;
  status: ServiceStatus;
  /** The last health probe, passed or failed, or successful scrape, whichever is later. `null` after a day without either. */
  checkedAt: string | null;
};

export type ServiceStates = {
  at: string;
  /** Every row of the registry, by name. A paused one is `unknown`, without figures. */
  services: ServiceState[];
};

/** The periods a series can be asked for, in days: `GET /api/castellum/services/:service/series?days=` (IKN-158). */
export const SERIES_DAYS = { least: 1, most: 30 } as const;

/** One interval of a series. A figure nobody measured is `null`, as everywhere in this file. */
export type SeriesPoint = TrafficFigures & {
  /** The start of the interval. */
  at: string;
};

export type ServiceSeries = {
  service: string;
  from: string;
  to: string;
  /** How wide an interval is. */
  bucketMs: number;
  /** One for each interval of the period, in order, without holes. */
  points: SeriesPoint[];
};
