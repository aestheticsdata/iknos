import type { FleetRouteKey, FleetRouteList, FleetRouteRow } from "@lib/interfaces/fleetRoutesTypes";
import type { RouteDetail, RouteKey } from "@lib/metricsTypes";
import type { RangeKey } from "@lib/timeRange";
import type { Polled } from "@lib/usePolledResource";

export type FleetKpisProps = {
  list: FleetRouteList | null;
};

export type FleetFiltersProps = {
  list: FleetRouteList | null;
};

export type FleetRoutesTableProps = {
  rows: FleetRouteRow[];
  thresholdMs: number;
  selected: FleetRouteKey | null;
  onSelect: (key: FleetRouteKey) => void;
};

export type RouteDetailPanelProps = {
  service: string;
  route: RouteKey;
  range: RangeKey;
  detail: Polled<RouteDetail>;
  onClose: () => void;
};
