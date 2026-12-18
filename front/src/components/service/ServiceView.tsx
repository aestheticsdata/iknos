"use client";

import { AlertsPanel } from "@components/alerts/AlertsPanel";
import { IssuesPanel } from "@components/issues/IssuesPanel";
import { LogPanel } from "@components/logs/LogPanel";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { SERVICE_TAB } from "@lib/interfaces/serviceViewTypes";
import { useServiceTab } from "@lib/serviceTabState";
import { useRouteList } from "@lib/useRouteMetrics";
import { useServiceRuntime, useServiceSignals } from "@lib/useServiceView";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";
import { ServiceHeader } from "./header/ServiceHeader";
import { ServiceTabs } from "./header/ServiceTabs";
import { RoutesCard } from "./overview/RoutesCard";
import { ServiceOverview } from "./overview/ServiceOverview";

import type { ServiceViewProps } from "@components/service/interfaces/serviceViewTypes";

/**
 * One service on its own page (IKN-142, `07-service-page.png`), opened from the sidebar: the
 * header, then Overview / Logs / Routes / Issues / Alerts, each pre-filtered on the service.
 */
export const ServiceView = ({ services }: ServiceViewProps) => {
  const [selected] = useSelectedService();
  const [range] = useTimeRange();
  const [tab, setTab] = useServiceTab();
  const runtime = useServiceRuntime(selected);
  const signals = useServiceSignals(selected, range, tab === SERVICE_TAB.overview);
  const routes = useRouteList(selected, range);
  const service = services.find((one) => one.name === selected);

  if (selected === null || service === undefined) {
    return (
      <p className="m-4 rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
        {SERVICE_PAGE_TEXT.notFound(selected ?? "")}
      </p>
    );
  }

  return (
    <div
      className="flex h-full min-h-0 flex-col gap-3 bg-ink-950 p-4"
      data-testid="service-view"
    >
      <ServiceHeader
        service={service}
        runtime={runtime.data}
      />
      <ServiceTabs
        tab={tab}
        onTab={(next) => void setTab(next)}
        routeCount={routes.data?.routes.length ?? null}
      />
      {tab === SERVICE_TAB.logs ? (
        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-ink-800">
          <LogPanel services={services} />
        </div>
      ) : (
        <div className="ik-scroll min-h-0 flex-1 overflow-y-auto">
          {tab === SERVICE_TAB.overview && (
            <ServiceOverview
              runtime={runtime.data}
              signals={signals.data}
              routes={routes.data}
            />
          )}
          {tab === SERVICE_TAB.routes && (
            <RoutesCard
              routes={routes.data}
              all
            />
          )}
          {tab === SERVICE_TAB.issues && <IssuesPanel service={selected} />}
          {tab === SERVICE_TAB.alerts && <AlertsPanel service={selected} />}
        </div>
      )}
    </div>
  );
};
