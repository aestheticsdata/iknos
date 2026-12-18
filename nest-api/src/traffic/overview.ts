import { DIRECT_SOURCE } from "./referrer";

import type { OverviewPoint, PeriodTotals, ShareRow } from "@contracts/traffic";
import type { SitePeriods, SiteTrafficBody } from "./interfaces/traffic-types";

/**
 * The all-sites figures of the traffic overview (IKN-130): KPIs this period and the one before,
 * the summed visitors / page-views series, and the outside sources across every site.
 */

const TOP_SOURCES = 8;

const ZERO: PeriodTotals = { visitorDays: 0, pageViews: 0, requests: 0, humanRequests: 0 };

/** The four counts a variation is computed on, out of a site's full totals. */
export const periodTotals = (traffic: SiteTrafficBody): PeriodTotals => {
  const { visitorDays, pageViews, requests, humanRequests } = traffic.totals;
  return { visitorDays, pageViews, requests, humanRequests };
};

const add = (a: PeriodTotals, b: PeriodTotals): PeriodTotals => ({
  visitorDays: a.visitorDays + b.visitorDays,
  pageViews: a.pageViews + b.pageViews,
  requests: a.requests + b.requests,
  humanRequests: a.humanRequests + b.humanRequests,
});

/** A bucket before the retention cut stays `null` only if it is `null` for every site. */
const plus = (a: number | null, b: number | null) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));

/** Every site's grid is the same window and zone, so bucket `i` is the same instant in each. */
const sumSeries = (sites: SitePeriods[]): OverviewPoint[] => {
  const grid = sites[0]?.traffic.series ?? [];
  return grid.map((point, i) =>
    sites.reduce<OverviewPoint>(
      (sum, { traffic }) => ({
        t: point.t,
        visitorDays: plus(sum.visitorDays, traffic.series[i]?.visitorDays ?? null),
        pageViews: plus(sum.pageViews, traffic.series[i]?.pageViews ?? null),
      }),
      { t: point.t, visitorDays: null, pageViews: null },
    ),
  );
};

/** Direct is not a source anyone acts on: the overview lists where people came *from*. */
const sumSources = (sites: SitePeriods[]): ShareRow[] => {
  const counts = new Map<string, number>();
  for (const { traffic } of sites)
    for (const source of traffic.sources)
      if (source.name !== DIRECT_SOURCE) counts.set(source.name, (counts.get(source.name) ?? 0) + source.visitorDays);
  return [...counts.entries()]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, TOP_SOURCES)
    .map(([name, visitorDays]) => ({ name, visitorDays }));
};

export const combineOverview = (sites: SitePeriods[]) => ({
  totals: sites.reduce((sum, site) => add(sum, periodTotals(site.traffic)), ZERO),
  previous: sites.reduce((sum, site) => add(sum, site.previous), ZERO),
  series: sumSeries(sites),
  topSources: sumSources(sites),
});
