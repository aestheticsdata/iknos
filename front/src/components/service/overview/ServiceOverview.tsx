import { KpiCard } from "@components/kpi/KpiCard";
import { formatBytes, formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { formatMs, formatPercent, formatRate, formatUptime } from "@lib/serviceFormat";
import { routeDigest, seriesStats } from "@lib/serviceOverview";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";
import { ProcessCard } from "./ProcessCard";
import { NotSetUp, RoutesCard } from "./RoutesCard";
import { ServiceChart } from "./ServiceChart";

import type { OverviewProps } from "@components/service/interfaces/serviceViewTypes";

const KPI = SERVICE_PAGE_TEXT.kpi;

/**
 * Overview (IKN-142): five KPIs, requests and p95 over the period, the busiest routes, the process.
 * A service without HTTP metrics gets "not set up" where the HTTP cards would be, never zeros.
 */
export const ServiceOverview = ({ runtime, signals, routes }: OverviewProps) => {
  const http = signals?.scraped === true;
  const throughput = seriesStats(signals?.throughput.points ?? []);
  const requests = routes === null ? null : routeDigest(routes.routes).requests;
  const node = runtime?.runtime ?? null;
  const proc = runtime?.process ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          label={KPI.throughput}
          value={http ? formatRate(signals.throughput.value) : MISSING}
          detail={
            http
              ? KPI.throughputDetail(formatRate(throughput.avg), formatRate(throughput.peak))
              : SERVICE_PAGE_TEXT.notSetUp
          }
        />
        <KpiCard
          label={KPI.errorRate}
          value={http ? `${formatPercent(signals.errorRate.value)} %` : MISSING}
          detail={
            http ? KPI.errorRateDetail(requests === null ? MISSING : formatCount(requests)) : SERVICE_PAGE_TEXT.notSetUp
          }
        />
        <KpiCard
          label={KPI.p95}
          value={http ? formatMs(signals.p95.value) : MISSING}
          detail={
            http
              ? KPI.p95Detail(routes === null ? MISSING : formatMs(routes.p95ThresholdMs))
              : SERVICE_PAGE_TEXT.notSetUp
          }
        />
        <KpiCard
          label={KPI.heap}
          value={node?.heapUsedBytes == null ? MISSING : formatBytes(node.heapUsedBytes)}
          detail={node === null ? SERVICE_PAGE_TEXT.noRuntime : KPI.heapDetail(formatMs(node.eventLoopLagMs))}
        />
        <KpiCard
          label={KPI.uptime}
          value={proc?.startedAt ? formatUptime(proc.startedAt) : MISSING}
          detail={
            proc === null ? SERVICE_PAGE_TEXT.noProcess : KPI.uptimeDetail(SERVICE_PAGE_TEXT.restarts(proc.restarts))
          }
        />
      </div>

      {http ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <ServiceChart
              title={SERVICE_PAGE_TEXT.requestsChart}
              unit={SERVICE_PAGE_TEXT.requestsUnit}
              points={signals.throughput.points}
              color="var(--color-chart-1)"
            />
            <ServiceChart
              title={SERVICE_PAGE_TEXT.latencyChart}
              unit={SERVICE_PAGE_TEXT.latencyUnit}
              points={signals.p95.points}
              color="var(--color-amber-400)"
            />
          </div>
          <RoutesCard routes={routes} />
        </>
      ) : (
        <NotSetUp />
      )}

      <ProcessCard runtime={runtime} />
    </div>
  );
};
