import type { RouteRow } from "@contracts/route-metrics";

/** One service's route list, as the fan-out collects it (IKN-135). */
export type ServiceRoutes = { service: string; routes: RouteRow[] };

export type TimeWindow = { from: Date; to: Date };
