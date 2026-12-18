"use client";

import { KpiCard } from "@components/kpi/KpiCard";
import { PanelSkeleton } from "@components/states/PanelSkeleton";
import { Button } from "@components/ui/button";
import { logsHref } from "@lib/logsHref";
import { formatLatency, linksToLogs } from "@lib/metricsFormat";
import { MISSING } from "@lib/missing";
import { formatPercent } from "@lib/serviceFormat";
import { METRICS_TEXT } from "@text/metrics";
import { X } from "lucide-react";
import Link from "next/link";
import { LatencyDistribution } from "./LatencyDistribution";
import { PercentileChart, PercentileLegend } from "./PercentileChart";
import { StatusCodes } from "./StatusCodes";

import type { RouteDetailPanelProps } from "@components/metrics/interfaces/metricsScreenTypes";

/**
 * One route in detail (IKN-135, `09-metrics-routes.png`), beside the table: p50 / p95 / errors
 * tiles, the latency distribution, the three percentiles over the range, the status split, and
 * the route's own log lines.
 */
export const RouteDetailPanel = ({ service, route, range, detail, onClose }: RouteDetailPanelProps) => {
  const data = detail.data;
  const title = `${route.method} ${route.route}`;

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      data-testid="route-detail"
      data-route={title}
    >
      <header className="flex flex-none items-start gap-2 border-b border-ink-800 p-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-mono text-xs text-slate-400">{service}</span>
          <h2 className="font-mono text-sm break-all text-slate-50">{title}</h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-slate-400"
          onClick={onClose}
          aria-label={METRICS_TEXT.closeDetail}
        >
          <X aria-hidden="true" />
        </Button>
      </header>

      <div className="ik-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {data === null ? (
          detail.error ? (
            <p className="text-xs text-slate-500">
              {detail.error}{" "}
              <button
                type="button"
                onClick={detail.reload}
                className="underline underline-offset-2 transition-colors duration-150 hover:text-slate-100"
                data-testid="route-detail-retry"
              >
                {METRICS_TEXT.retry}
              </button>
            </p>
          ) : (
            <PanelSkeleton />
          )
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              <KpiCard
                label={METRICS_TEXT.colP50}
                value={formatLatency(data.summary.p50)}
              />
              <KpiCard
                label={METRICS_TEXT.colP95}
                value={formatLatency(data.summary.p95)}
              />
              <KpiCard
                label={METRICS_TEXT.errorRate}
                value={data.summary.errorRate === null ? MISSING : `${formatPercent(data.summary.errorRate)}%`}
              />
            </div>

            <LatencyDistribution
              buckets={data.distribution}
              thresholdMs={data.p95ThresholdMs}
            />

            <section className="flex min-h-56 flex-col gap-2">
              <header className="flex items-center gap-2 text-xs text-slate-400">
                <span className="flex-1">
                  {METRICS_TEXT.percentiles} · {METRICS_TEXT.rangeLabel(range)}
                </span>
                <PercentileLegend sloMs={data.p95ThresholdMs} />
              </header>
              <div className="flex min-h-48 flex-1 flex-col">
                <PercentileChart detail={data} />
              </div>
            </section>

            <StatusCodes split={data.status} />

            {linksToLogs(data.summary) && (
              <Link
                href={logsHref({ range, values: { service, route: route.route } })}
                className="self-start text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
                data-testid="route-logs-link"
              >
                {METRICS_TEXT.toLogs}
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
};
