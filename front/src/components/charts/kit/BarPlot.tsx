"use client";

import { chartConfigOf } from "@components/charts/kit/chartConfig";
import { plotGrid, plotLegend, plotTooltip, plotXAxis, plotYAxis } from "@components/charts/kit/plotChrome";
import { ChartContainer } from "@components/ui/chart";
import { RECHARTS_BAR_MOTION } from "@lib/charts/motion";
import { PLOT } from "@lib/charts/plot";
import { cn } from "@lib/utils";
import { Bar, BarChart } from "recharts";

import type { BarPlotProps } from "@components/charts/kit/interfaces/kitTypes";

/**
 * Bars (IKN-127): solid colour, no gradient, 1 px rounding on top, a 2 px gap. Stacked segments
 * are solid too; only the top segment of a stack is rounded.
 */
export const BarPlot = ({
  data,
  xKey,
  series,
  stacked = false,
  formatX,
  formatY,
  onSelectIndex,
  className,
}: BarPlotProps) => (
  <ChartContainer
    config={chartConfigOf(series)}
    className={cn("aspect-auto h-48 w-full", className)}
  >
    <BarChart
      data={data}
      barCategoryGap={PLOT.barGap}
      className={onSelectIndex ? "cursor-pointer" : undefined}
      onClick={(state) => {
        const index = Number(state?.activeTooltipIndex);
        if (onSelectIndex && Number.isInteger(index) && index >= 0) onSelectIndex(index);
      }}
      margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
    >
      {plotGrid()}
      {plotXAxis(xKey, formatX)}
      {plotYAxis(formatY)}
      {plotTooltip()}
      {plotLegend(series.length)}
      {series.map((s, i) => (
        <Bar
          key={s.key}
          dataKey={s.key}
          fill={s.color}
          stackId={stacked ? "stack" : undefined}
          radius={!stacked || i === series.length - 1 ? PLOT.barRadius : 0}
          {...RECHARTS_BAR_MOTION}
        />
      ))}
    </BarChart>
  </ChartContainer>
);
