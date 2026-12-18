"use client";

import { FleetFilters } from "@components/metrics/fleet/FleetFilters";
import { FleetKpis } from "@components/metrics/fleet/FleetKpis";
import { FleetRoutesTable } from "@components/metrics/fleet/FleetRoutesTable";
import { ErrorState } from "@components/states/ErrorState";
import { TableSkeleton } from "@components/states/TableSkeleton";
import { useTimeRange } from "@lib/chassisState";
import { useRouteMethodFilter, useRouteServiceFilter, useRouteSort, useSelectedFleetRoute } from "@lib/fleetRouteState";
import { sameFleetRoute, viewRows } from "@lib/fleetRoutes";
import { useFleetRoutes } from "@lib/useFleetRoutes";
import { useRouteDetail } from "@lib/useRouteMetrics";
import { METRICS_TEXT } from "@text/metrics";
import { RouteDetailPanel } from "./detail/RouteDetailPanel";

/**
 * The metrics screen (IKN-135, `09-metrics-routes.png`): HTTP routes across every scraped service.
 * Filters and the sort toggle, four KPIs, the route table, and the chosen route's detail beside it
 * from 1024 px (under it below). Nothing opens on arrival: the KPIs already name the slowest
 * route, and the table is the screen.
 */
export const MetricsView = () => {
  const [range] = useTimeRange();
  const [service] = useRouteServiceFilter();
  const [method] = useRouteMethodFilter();
  const [sort] = useRouteSort();
  const [selected, select] = useSelectedFleetRoute();

  const list = useFleetRoutes(range);
  const rows = viewRows(list.data?.routes ?? [], { service, method, sort });
  const open = rows.find((row) => sameFleetRoute(row, selected)) ?? null;
  const detail = useRouteDetail({ service: open?.service ?? null, range, route: open });

  return (
    <div
      className="flex h-full min-h-0 bg-ink-950"
      data-testid="metrics-view"
    >
      <div className="ik-scroll flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <header className="flex flex-col gap-3">
          <h1 className="font-display text-2xl font-semibold text-slate-50">{METRICS_TEXT.fleetTitle}</h1>
          <FleetFilters list={list.data} />
        </header>

        <FleetKpis list={list.data} />

        <section className="flex flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900">
          {list.data === null ? (
            list.error ? (
              <ErrorState
                title={METRICS_TEXT.fleetFailed}
                onRetry={list.reload}
                retryLabel={METRICS_TEXT.retry}
                copyLabel={METRICS_TEXT.retry}
                className="p-6"
              />
            ) : (
              <TableSkeleton />
            )
          ) : list.data.services.length === 0 ? (
            <p
              className="p-6 text-center text-xs text-slate-500"
              data-testid="metrics-notice"
            >
              {METRICS_TEXT.noScraped}
            </p>
          ) : (
            <FleetRoutesTable
              rows={rows}
              thresholdMs={list.data.p95ThresholdMs}
              selected={open}
              onSelect={select}
            />
          )}
        </section>

        {open !== null && (
          <section className="rounded-xl border border-ink-800 bg-ink-900 lg:hidden">
            <RouteDetailPanel
              service={open.service}
              route={open}
              range={range}
              detail={detail}
              onClose={() => select(null)}
            />
          </section>
        )}
      </div>

      {open !== null && (
        <aside className="hidden w-panel-wide flex-none border-l border-ink-800 bg-ink-900 lg:block">
          <RouteDetailPanel
            key={`${open.service} ${open.method} ${open.route}`}
            service={open.service}
            route={open}
            range={range}
            detail={detail}
            onClose={() => select(null)}
          />
        </aside>
      )}
    </div>
  );
};
