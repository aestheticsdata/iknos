"use client";

import { chartConfigOf } from "@components/charts/kit/chartConfig";
import { plotGrid, plotLegend, plotTooltip, plotXAxis, plotYAxis } from "@components/charts/kit/plotChrome";
import { ChartContainer } from "@components/ui/chart";
import { MOTION } from "@lib/charts/motion";
import { PLOT } from "@lib/charts/plot";
import { cn } from "@lib/utils";
import { useId } from "react";
import { Area, AreaChart, Line, LineChart, ReferenceLine } from "recharts";

import type { CartesianPlotProps } from "@components/charts/kit/interfaces/kitTypes";

/**
 * A time series (IKN-127). One series is a line with a light area under it (one hue, 0.2 → 0); two
 * or more are lines only, never stacked areas — README §6: "no area under a multi-line chart".
 * Monotone curves, so a series that touches zero never dips below it.
 */
export const AreaPlot = ({
  data,
  xKey,
  series,
  formatX,
  formatY,
  className,
  threshold = null,
  step = false,
}: CartesianPlotProps) => {
  const gradientId = useId().replace(/:/g, "");
  const config = chartConfigOf(series);
  const single = series.length === 1 ? series[0] : null;

  if (single) {
    return (
      <ChartContainer
        config={config}
        className={cn("aspect-auto h-48 w-full", className)}
      >
        <AreaChart
          data={data}
          margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={single.color}
                stopOpacity={PLOT.areaTopOpacity}
              />
              <stop
                offset={PLOT.areaMidOffset}
                stopColor={single.color}
                stopOpacity={PLOT.areaMidOpacity}
              />
              <stop
                offset="100%"
                stopColor={single.color}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          {plotGrid()}
          {plotXAxis(xKey, formatX)}
          {plotYAxis(formatY)}
          {plotTooltip()}
          {threshold !== null && (
            <ReferenceLine
              y={threshold}
              stroke="var(--color-slate-400)"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />
          )}
          <Area
            dataKey={single.key}
            type={step ? "stepAfter" : "monotoneX"}
            stroke={single.color}
            strokeWidth={PLOT.strokeWidth}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
            className={MOTION.drawX}
          />
        </AreaChart>
      </ChartContainer>
    );
  }

  return (
    <ChartContainer
      config={config}
      className={cn("aspect-auto h-48 w-full", className)}
    >
      <LineChart
        data={data}
        margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
      >
        {plotGrid()}
        {plotXAxis(xKey, formatX)}
        {plotYAxis(formatY)}
        {plotTooltip()}
        {plotLegend(series.length)}
        {threshold !== null && (
          <ReferenceLine
            y={threshold}
            stroke="var(--color-slate-400)"
            strokeDasharray="4 4"
            ifOverflow="extendDomain"
          />
        )}
        {series.map((s) => (
          <Line
            key={s.key}
            dataKey={s.key}
            type="monotoneX"
            stroke={s.color}
            strokeWidth={PLOT.strokeWidth}
            dot={false}
            isAnimationActive={false}
            className={MOTION.drawX}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
};
