import type { RouteDigest, SeriesStats } from "@lib/interfaces/serviceViewTypes";
import type { RouteRow } from "@lib/metricsTypes";
import type { SignalPoint } from "@lib/serviceTypes";

/** The overview's top-routes table length (IKN-142). */
export const TOP_ROUTES = 8;

/** Average and peak over the buckets that have a reading; gaps are not zeros. */
export function seriesStats(points: SignalPoint[]): SeriesStats {
  const values = points.map((point) => point.v).filter((value): value is number => value !== null);
  if (values.length === 0) return { avg: null, peak: null };
  return { avg: values.reduce((sum, value) => sum + value, 0) / values.length, peak: Math.max(...values) };
}

/** Requests over the period, and the busiest routes first. */
export function routeDigest(routes: RouteRow[], limit: number = TOP_ROUTES): RouteDigest {
  return {
    requests: routes.reduce((sum, route) => sum + route.requests, 0),
    top: [...routes].sort((a, b) => b.requests - a.requests).slice(0, limit),
  };
}
