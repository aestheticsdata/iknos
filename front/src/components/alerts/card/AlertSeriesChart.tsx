"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { StateStrip } from "@components/charts/kit/StateStrip";
import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { formatValue } from "@lib/alertFormat";
import { SERIES_KIND } from "@lib/interfaces/alertScreenTypes";
import { timeOfDay } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ALERTS_TEXT } from "@text/alerts";

import type { AlertSeriesChartProps } from "@components/alerts/interfaces/alertsScreenTypes";

const STATE_INK = {
  firing: "var(--color-red-500)",
  pending: "var(--color-amber-500)",
  ok: "var(--color-slate-800)",
  resolved: "var(--color-slate-800)",
};

/**
 * The card's chart by rule kind (IKN-134, ANSWERS §16): a single-value rule draws its reading as a
 * step line with the threshold dashed across; a state rule (health down and the like) draws the
 * 24 h state strip. The engine records a reading on each transition only, so the line steps.
 */
export const AlertSeriesChart = ({ alert, series }: AlertSeriesChartProps) => {
  const { tz } = useZone();

  if (series === null) return <ChartSkeleton className="h-20" />;

  if (series.kind === SERIES_KIND.value && series.points.length > 0) {
    return (
      <AreaPlot
        className="h-20"
        data={series.points.map((point) => ({ at: timeOfDay(point.ts, tz), value: point.value }))}
        xKey="at"
        series={[{ key: "value", label: ALERTS_TEXT.current, color: "var(--color-red-400)" }]}
        formatY={(value) => formatValue(Number(value), alert.unit)}
        threshold={series.threshold}
        step
      />
    );
  }

  if (series.segments.length === 0) return <p className="text-xs text-slate-500">{ALERTS_TEXT.seriesFailed}</p>;

  return (
    <div className="flex flex-col gap-1.5">
      <StateStrip
        segments={series.segments.map((segment) => ({
          start: Date.parse(segment.from),
          end: Date.parse(segment.to),
          state: segment.state,
        }))}
        colors={STATE_INK}
        from={Date.parse(series.from)}
        to={Date.parse(series.to)}
        className="h-3"
      />
      <div className="flex justify-between font-mono text-micro text-slate-500">
        <span>{timeOfDay(series.from, tz)}</span>
        <span>{ALERTS_TEXT.timelineNow}</span>
      </div>
    </div>
  );
};
