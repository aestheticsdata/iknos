"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { formatLatency, PERCENTILE } from "@lib/metricsFormat";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { METRICS_TEXT } from "@text/metrics";

import type { PlotSeries } from "@lib/charts/interfaces/plotTypes";
import type { RouteDetail } from "@lib/metricsTypes";

/** p50, p95 and p99, each its own line on one scale: the gap between them is the tail. */
const SERIES: PlotSeries[] = [
  { key: "p50", label: PERCENTILE.p50, color: "var(--color-chart-3)" },
  { key: "p95", label: PERCENTILE.p95, color: "var(--color-chart-1)" },
  { key: "p99", label: PERCENTILE.p99, color: "var(--color-chart-2)" },
];

/**
 * p50, p95 and p99 over the range on **one** scale (IKN-23 §2), on the chart kit's `AreaPlot`: three
 * lines and the SLO as the dashed threshold. The floor is zero, because a latency's size is what is
 * being compared. An interval the server could not quote is `null` and leaves a gap.
 */
export const PercentileChart = ({ detail }: PercentileChartProps) => {
  const { tz } = useZone();

  const data = detail.p95.points.map((point, index) => ({
    at: timeLabel(Date.parse(point.t), detail.bucketMs, tz),
    p50: detail.p50.points[index]?.v ?? null,
    p95: point.v,
    p99: detail.p99.points[index]?.v ?? null,
  }));
  const known = data.some((row) => row.p95 !== null || row.p99 !== null);

  return known ? (
    <div
      role="img"
      aria-label={METRICS_TEXT.chartLabel(`${detail.summary.method} ${detail.summary.route}`)}
      className="flex min-h-0 flex-1 flex-col"
      data-testid="percentile-chart"
    >
      <AreaPlot
        className="h-full min-h-48"
        data={data}
        xKey="at"
        series={SERIES}
        threshold={detail.p95ThresholdMs}
        formatY={(value) => formatLatency(Number(value))}
      />
    </div>
  ) : (
    <p className="flex flex-1 items-center justify-center text-row text-slate-500">{METRICS_TEXT.noChart}</p>
  );
};

type PercentileChartProps = {
  detail: RouteDetail;
};

/** The legend, in the card header: the SLO the dashed line stands for (the series have the chart's own). */
export const PercentileLegend = ({ sloMs }: PercentileLegendProps) =>
  sloMs === null ? null : (
    <span className="flex items-center gap-1.25 text-micro text-slate-400">
      <span className="w-3 border-t border-dashed border-slate-400" />
      {METRICS_TEXT.slo(formatLatency(sloMs))}
    </span>
  );

type PercentileLegendProps = {
  sloMs: number | null;
};
