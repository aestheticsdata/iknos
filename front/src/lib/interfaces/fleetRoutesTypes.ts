import type { Meta } from "@lib/logTypes";
import type { RouteRow } from "@lib/metricsTypes";

/** Mirrors `contracts/route-metrics.ts` (IKN-135). */
export type FleetRouteRow = RouteRow & { service: string };

export type FleetRouteKpis = {
  requests: number;
  ratePerSec: number | null;
  /** Percent, 0–100. */
  errorRate: number | null;
  errors: number;
  p95WeightedMs: number | null;
  slowest: { service: string; method: string; route: string; p95: number } | null;
};

export type FleetRouteList = {
  from: string;
  to: string;
  p95ThresholdMs: number;
  services: string[];
  kpis: FleetRouteKpis;
  routes: FleetRouteRow[];
  meta: Meta;
};

/** What the p95 / p99 / Errors / Volume toggle sorts the table by. */
export const ROUTE_SORT = { p95: "p95", p99: "p99", errors: "errors", volume: "volume" } as const;

export type RouteSort = (typeof ROUTE_SORT)[keyof typeof ROUTE_SORT];

/** The table's filters and order, as the URL holds them. */
export type FleetRouteView = {
  service: string | null;
  method: string | null;
  sort: RouteSort;
};

/** One route of one service: what the table selects and the panel opens. */
export type FleetRouteKey = { service: string; method: string; route: string };
