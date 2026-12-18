"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { formatMs, formatRate } from "@lib/serviceFormat";
import { timeOfDay } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";

import type { ServiceChartProps } from "@components/service/interfaces/serviceViewTypes";

/** Requests or p95 over the period, one bucket per point the API returns. */
export const ServiceChart = ({ title, unit, points, color }: ServiceChartProps) => {
  const { tz } = useZone();
  const format = unit === SERVICE_PAGE_TEXT.latencyUnit ? formatMs : formatRate;

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4">
      <h2 className="flex items-baseline gap-1.5 text-sm font-medium text-slate-200">
        {title}
        <span className="font-mono text-micro text-slate-500">{unit}</span>
      </h2>
      <AreaPlot
        className="h-40"
        data={points.map((point) => ({ at: timeOfDay(point.t, tz), value: point.v }))}
        xKey="at"
        series={[{ key: "value", label: title, color }]}
        formatY={(value) => format(Number(value))}
      />
    </section>
  );
};
