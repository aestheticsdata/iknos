import type { RouteRow } from "@lib/metricsTypes";

/** The service page's tabs (IKN-142); the tab lives in `?tab=`. */
export const SERVICE_TAB = {
  overview: "overview",
  logs: "logs",
  routes: "routes",
  issues: "issues",
  alerts: "alerts",
} as const;

export type ServiceTab = (typeof SERVICE_TAB)[keyof typeof SERVICE_TAB];

/** Average and peak of a series, `null` when it holds no reading. */
export type SeriesStats = { avg: number | null; peak: number | null };

/** The overview's routes digest: total requests and the busiest routes. */
export type RouteDigest = { requests: number; top: RouteRow[] };
