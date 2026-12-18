"use client";

import { useTrafficOverview } from "@lib/useTraffic";
import { TRAFFIC_TEXT } from "@text/traffic";
import { LoadState } from "../LoadState";
import { OverviewChart } from "./OverviewChart";
import { OverviewKpis } from "./OverviewKpis";
import { SiteCard } from "./SiteCard";

import type { TrafficOverviewProps } from "@components/traffic/interfaces/trafficViewTypes";

/**
 * Every site, in theme D (IKN-130, `02-traffic.png`): the all-sites KPIs, the chart card with its
 * Visitors / Page views / Sources switch, then one card per site, busiest first.
 */
export const TrafficOverview = ({ range }: TrafficOverviewProps) => {
  const overview = useTrafficOverview(true, range);

  if (overview.data === null) {
    return (
      <LoadState
        error={overview.error}
        onRetry={overview.reload}
      />
    );
  }

  const data = overview.data;

  return (
    <div
      className="ik-scroll flex h-full flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="traffic-overview"
    >
      <header className="flex items-baseline gap-3">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{TRAFFIC_TEXT.screenTitle}</h1>
        <span className="font-mono text-xs text-slate-500">{TRAFFIC_TEXT.rangeLabel(range)}</span>
      </header>
      <OverviewKpis
        totals={data.totals}
        previous={data.previous}
      />
      <OverviewChart overview={data} />
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-sm font-semibold text-slate-100">{TRAFFIC_TEXT.sitesTitle}</h2>
        {data.sites.length === 0 ? (
          <p className="text-xs text-slate-500">{TRAFFIC_TEXT.noSites}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-site-cards">
            {data.sites.map((site) => (
              <li key={site.service}>
                <SiteCard site={site} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
