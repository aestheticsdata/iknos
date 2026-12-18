import { sameFleetRoute } from "@lib/fleetRoutes";
import { formatCount } from "@lib/format";
import { formatLatency } from "@lib/metricsFormat";
import { MISSING } from "@lib/missing";
import { formatPercent } from "@lib/serviceFormat";
import { cn } from "@lib/utils";
import { METRICS_TEXT } from "@text/metrics";

import type { FleetRoutesTableProps } from "@components/metrics/interfaces/metricsScreenTypes";

/** Over the alert threshold is red; past three quarters of it, amber (IKN-135). */
const latencyInk = (ms: number | null, thresholdMs: number) =>
  ms === null
    ? "text-slate-500"
    : ms > thresholdMs
      ? "text-red-400"
      : ms > thresholdMs * 0.75
        ? "text-amber-300"
        : "text-slate-200";

/**
 * Routes across services (IKN-135): service, method and route, requests, p50 / p95 / p99 inked
 * against the alert threshold, error %. A row opens the route's detail. At least 560 px wide, so
 * the panel beside it never crushes it — the card scrolls sideways instead.
 */
export const FleetRoutesTable = ({ rows, thresholdMs, selected, onSelect }: FleetRoutesTableProps) =>
  rows.length === 0 ? (
    <p className="p-6 text-center text-xs text-slate-500">{METRICS_TEXT.fleetEmpty}</p>
  ) : (
    <div className="ik-scroll-x overflow-x-auto">
      <table className="w-full min-w-table-min text-left text-xs">
        <thead className="border-b border-ink-800 text-slate-500">
          <tr>
            <th className="px-4 py-2 font-normal">{METRICS_TEXT.colService}</th>
            <th className="px-4 py-2 font-normal">{METRICS_TEXT.colRoute}</th>
            <th className="px-4 py-2 text-right font-normal">{METRICS_TEXT.colRequests}</th>
            <th className="px-4 py-2 text-right font-normal">{METRICS_TEXT.colP50}</th>
            <th className="px-4 py-2 text-right font-normal">{METRICS_TEXT.colP95}</th>
            <th className="px-4 py-2 text-right font-normal">{METRICS_TEXT.colP99}</th>
            <th className="px-4 py-2 text-right font-normal">{METRICS_TEXT.colErr}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const active = sameFleetRoute(row, selected);
            return (
              <tr
                key={`${row.service} ${row.method} ${row.route}`}
                className={cn(
                  "cursor-pointer border-b border-ink-800 transition-colors duration-150 last:border-b-0",
                  active ? "bg-cyan-950" : "hover:bg-ink-850",
                )}
                onClick={() => onSelect(row)}
                data-testid="route-row"
              >
                <td className="px-4 py-2 font-mono text-slate-400">{row.service}</td>
                <td className="max-w-md px-4 py-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(row);
                    }}
                    aria-pressed={active}
                    className="flex min-w-0 items-center gap-2 text-left"
                  >
                    <span className="rounded border border-ink-800 bg-ink-850 px-1 font-mono text-micro text-slate-300">
                      {row.method}
                    </span>
                    <span className="truncate font-mono text-slate-100">{row.route}</span>
                  </button>
                </td>
                <td className="px-4 py-2 text-right font-mono text-slate-300 tabular-nums">
                  {formatCount(row.requests)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-slate-300 tabular-nums">{formatLatency(row.p50)}</td>
                <td className={cn("px-4 py-2 text-right font-mono tabular-nums", latencyInk(row.p95, thresholdMs))}>
                  {formatLatency(row.p95)}
                </td>
                <td className={cn("px-4 py-2 text-right font-mono tabular-nums", latencyInk(row.p99, thresholdMs))}>
                  {formatLatency(row.p99)}
                </td>
                <td
                  className={cn(
                    "px-4 py-2 text-right font-mono tabular-nums",
                    (row.errorRate ?? 0) > 0 ? "text-red-400" : "text-slate-500",
                  )}
                >
                  {row.errorRate === null ? MISSING : `${formatPercent(row.errorRate)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
