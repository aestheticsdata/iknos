"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { formatMs, formatRate } from "@lib/serviceFormat";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";

import type { ServiceChartProps } from "@components/service/interfaces/serviceViewTypes";

/**
 * The axis's granularity is the points' own spacing: hourly points read `18:00`, not the
 * `18:41:32.188` a full clock printed on every tick.
 */
const labelStep = (points: ServiceChartProps["points"]) =>
  points.length < 2 ? 60_000 : Date.parse(points[1].t) - Date.parse(points[0].t);

/** Requests or p95 over the period, one bucket per point the API returns. */
export const ServiceChart = ({ title, unit, points, color }: ServiceChartProps) => {
  const { tz } = useZone();
  const step = labelStep(points);
  const format = unit === SERVICE_PAGE_TEXT.latencyUnit ? formatMs : formatRate;

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4">
      <h2 className="flex items-baseline gap-1.5 text-sm font-medium text-slate-200">
        {title}
        <span className="font-mono text-micro text-slate-500">{unit}</span>
      </h2>
      <AreaPlot
        className="h-40"
        data={points.map((point) => ({ at: timeLabel(Date.parse(point.t), step, tz), value: point.v }))}
        xKey="at"
        series={[{ key: "value", label: title, color }]}
        formatY={(value) => format(Number(value))}
      />
    </section>
  );
};
