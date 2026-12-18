import { EmptyState } from "@components/states/EmptyState";
import { EMPTY } from "@components/states/interfaces/stateTypes";
import { formatCount } from "@lib/format";
import { formatMs, formatPercent } from "@lib/serviceFormat";
import { routeDigest } from "@lib/serviceOverview";
import { cn } from "@lib/utils";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";

import type { RoutesCardProps } from "@components/service/interfaces/serviceViewTypes";

/** The busiest routes (overview) or all of them (Routes tab): requests, p95, 5xx share. */
export const RoutesCard = ({ routes, all = false }: RoutesCardProps) => {
  const rows =
    routes === null ? [] : all ? routeDigest(routes.routes, routes.routes.length).top : routeDigest(routes.routes).top;

  return (
    <section
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900"
      data-testid="service-routes"
    >
      <h2 className="px-4 pt-4 pb-2 text-sm font-medium text-slate-200">
        {all ? SERVICE_PAGE_TEXT.allRoutes : SERVICE_PAGE_TEXT.topRoutes}
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 pb-4 text-xs text-slate-400">{SERVICE_PAGE_TEXT.noRoutes}</p>
      ) : (
        <div className="ik-scroll-x overflow-x-auto">
          <table className="w-full min-w-md text-left text-xs">
            <thead className="border-y border-ink-800 text-slate-500">
              <tr>
                <th className="px-4 py-2 font-normal">{SERVICE_PAGE_TEXT.colRoute}</th>
                <th className="px-4 py-2 text-right font-normal">{SERVICE_PAGE_TEXT.colRequests}</th>
                <th className="px-4 py-2 text-right font-normal">{SERVICE_PAGE_TEXT.colP95}</th>
                <th className="px-4 py-2 text-right font-normal">{SERVICE_PAGE_TEXT.colErrors}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.method} ${row.route}`}
                  className="border-b border-ink-800 last:border-b-0"
                >
                  <td className="max-w-md truncate px-4 py-2 font-mono text-slate-200">
                    <span className="mr-2 text-slate-500">{row.method}</span>
                    {row.route}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-200 tabular-nums">
                    {formatCount(row.requests)}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-2 text-right font-mono tabular-nums",
                      routes !== null && row.p95 !== null && row.p95 > routes.p95ThresholdMs
                        ? "text-amber-300"
                        : "text-slate-200",
                    )}
                  >
                    {formatMs(row.p95)}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-2 text-right font-mono tabular-nums",
                      (row.errorRate ?? 0) > 0 ? "text-red-300" : "text-slate-500",
                    )}
                  >
                    {formatPercent(row.errorRate)} %
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

/** Per-card "not set up" for a service without HTTP metrics (fronts without /metrics). */
export const NotSetUp = () => (
  <EmptyState
    kind={EMPTY.setup}
    title={SERVICE_PAGE_TEXT.notSetUp}
    body={SERVICE_PAGE_TEXT.notSetUpBody}
    className="rounded-xl border border-ink-800 bg-ink-900"
  />
);
