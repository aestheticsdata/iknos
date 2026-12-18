import type { PeriodTotals, SiteSummary, SiteTraffic, TrafficOverview } from "@lib/interfaces/trafficTypes";
import type { RangeKey } from "@lib/timeRange";

/** The site a panel belongs to and the range it was read over — what every route link carries. */
export type SiteScope = {
  service: string;
  range: RangeKey;
};

export type TrafficOverviewProps = {
  range: RangeKey;
};

export type OverviewKpisProps = {
  totals: PeriodTotals;
  previous: PeriodTotals;
};

export type OverviewChartProps = {
  overview: TrafficOverview;
};

export type SiteCardProps = {
  site: SiteSummary;
};

export type SiteKpisProps = {
  traffic: SiteTraffic;
};

export type SiteChartProps = {
  traffic: SiteTraffic;
};

export type CountriesDevicesProps = {
  traffic: SiteTraffic;
};
