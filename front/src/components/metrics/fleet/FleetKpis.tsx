import { KpiCard } from "@components/kpi/KpiCard";
import { formatCount } from "@lib/format";
import { formatLatency } from "@lib/metricsFormat";
import { MISSING } from "@lib/missing";
import { formatPercent, formatRate } from "@lib/serviceFormat";
import { METRICS_TEXT } from "@text/metrics";

import type { FleetKpisProps } from "@components/metrics/interfaces/metricsScreenTypes";

/** Requests, error rate, latency p95 and the slowest route, over every scraped service (IKN-135). */
export const FleetKpis = ({ list }: FleetKpisProps) => {
  const kpis = list?.kpis ?? null;

  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      data-testid="metrics-kpis"
    >
      <KpiCard
        label={METRICS_TEXT.kpiRequests}
        value={kpis ? formatCount(kpis.requests) : MISSING}
        detail={kpis ? METRICS_TEXT.kpiRequestsDetail(formatRate(kpis.ratePerSec)) : undefined}
      />
      <KpiCard
        label={METRICS_TEXT.kpiErrors}
        value={kpis?.errorRate == null ? MISSING : `${formatPercent(kpis.errorRate)}%`}
        detail={kpis ? METRICS_TEXT.kpiErrorsDetail(formatCount(kpis.errors)) : undefined}
      />
      <KpiCard
        label={METRICS_TEXT.kpiP95}
        value={kpis ? formatLatency(kpis.p95WeightedMs) : MISSING}
        detail={METRICS_TEXT.kpiP95Detail}
      />
      <KpiCard
        label={METRICS_TEXT.kpiSlowest}
        value={kpis?.slowest ? formatLatency(kpis.slowest.p95) : MISSING}
        detail={kpis?.slowest ? `${kpis.slowest.method} ${kpis.slowest.route} · ${kpis.slowest.service}` : undefined}
      />
    </div>
  );
};
