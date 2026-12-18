"use client";

import { useSiteTraffic } from "@lib/useTraffic";
import { TRAFFIC_TEXT } from "@text/traffic";
import { LoadState } from "../LoadState";
import { AudiencePanel } from "./AudiencePanel";
import { BrokenLinks } from "./BrokenLinks";
import { CampaignsTable } from "./CampaignsTable";
import { CountriesDevices } from "./CountriesDevices";
import { HourOfDay } from "./HourOfDay";
import { PagesTable } from "./PagesTable";
import { SetupPanel } from "./SetupPanel";
import { SiteChart } from "./SiteChart";
import { SiteHeader } from "./SiteHeader";
import { SiteKpis } from "./SiteKpis";
import { SourcesTable } from "./SourcesTable";
import { StatusPanel } from "./StatusPanel";

import type { SiteScope } from "../interfaces/trafficViewTypes";

/**
 * One site's dashboard (spec §6.2): the headline numbers, the series, then the tables in two
 * columns — one below the rail breakpoint. The page scrolls inside the work area.
 */
export const SiteTrafficView = ({ service, range }: SiteScope) => {
  const traffic = useSiteTraffic(service, range);
  const scope = { service, range };

  if (traffic.data === null) {
    return (
      <LoadState
        error={traffic.error}
        onRetry={traffic.reload}
      />
    );
  }

  const data = traffic.data;

  /* A site nobody requested in the range gets a sentence, not six zeros dressed as data (spec §6). */
  if (data.totals.requests === 0) {
    return (
      <div
        className="flex h-full flex-col gap-4 bg-ink-950 p-4"
        data-testid="traffic-site"
      >
        <SiteHeader
          scope={scope}
          traffic={data}
        />
        <p className="text-xs text-slate-500">{TRAFFIC_TEXT.noRequests}</p>
      </div>
    );
  }

  return (
    <div
      className="ik-scroll flex h-full flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="traffic-site"
    >
      <SiteHeader
        scope={scope}
        traffic={data}
      />
      <SiteKpis traffic={data} />
      <SiteChart traffic={data} />
      {/* The drawn grid (`10-traffic-site.png`), then the panels the mock leaves out, same cards. */}
      <div className="grid flex-none grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <PagesTable
          title={TRAFFIC_TEXT.topPages}
          scope={scope}
          rows={data.topPages}
          more={data.morePages}
        />
        <SourcesTable
          scope={scope}
          rows={data.sources}
        />
        <CountriesDevices traffic={data} />
      </div>
      <div className="grid flex-none grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <PagesTable
          title={TRAFFIC_TEXT.entryPages}
          scope={scope}
          rows={data.entryPages}
          more={0}
        />
        {data.campaigns.length > 0 && <CampaignsTable rows={data.campaigns} />}
        <HourOfDay hours={data.hourOfDay} />
        <AudiencePanel traffic={data} />
        <StatusPanel traffic={data} />
        <BrokenLinks
          scope={scope}
          rows={data.brokenLinks}
        />
        <SetupPanel traffic={data} />
      </div>
    </div>
  );
};
