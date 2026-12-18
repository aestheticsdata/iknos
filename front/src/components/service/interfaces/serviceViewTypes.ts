import type { ServiceTab } from "@lib/interfaces/serviceViewTypes";
import type { RouteList } from "@lib/metricsTypes";
import type { Service } from "@lib/services";
import type { ServiceRuntime, ServiceSignals, SignalPoint } from "@lib/serviceTypes";

export type ServiceViewProps = {
  services: Service[];
};

export type ServiceHeaderProps = {
  service: Service;
  runtime: ServiceRuntime | null;
};

export type ServiceTabsProps = {
  tab: ServiceTab;
  onTab: (tab: ServiceTab) => void;
  routeCount: number | null;
};

export type OverviewProps = {
  runtime: ServiceRuntime | null;
  signals: ServiceSignals | null;
  routes: RouteList | null;
};

export type RoutesCardProps = {
  routes: RouteList | null;
  /** Show every route (the Routes tab) or the busiest few (the overview). */
  all?: boolean;
};

export type ProcessCardProps = {
  runtime: ServiceRuntime | null;
};

export type ServiceChartProps = {
  title: string;
  unit: string;
  points: SignalPoint[];
  color: string;
};
