import { ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@components/ui/chart";
import { PLOT } from "@lib/charts/plot";
import { CartesianGrid, XAxis, YAxis } from "recharts";

import type { PlotFormat } from "@components/charts/kit/interfaces/kitTypes";

/**
 * The parts every theme D Cartesian chart draws the same way (handoff README §6): a thin solid grid,
 * mono slate-400 ticks with no axis line but a slate-800 baseline, a crosshair tooltip on the
 * popover surface, and a legend top-right once there are two series.
 *
 * Plain functions returning elements, not components: Recharts finds its children by type, and a
 * wrapper component around `<XAxis>` is invisible to it.
 */
const TICK = { fill: "var(--color-plot-tick)", fontSize: PLOT.tickSize, fontFamily: "var(--font-mono)" };

export const plotGrid = () => (
  <CartesianGrid
    vertical={false}
    stroke="var(--color-plot-grid)"
  />
);

export const plotXAxis = (dataKey: string, format?: PlotFormat) => (
  <XAxis
    dataKey={dataKey}
    tick={TICK}
    tickLine={false}
    axisLine={{ stroke: "var(--color-plot-baseline)" }}
    tickMargin={6}
    minTickGap={24}
    tickFormatter={format}
  />
);

export const plotYAxis = (format?: PlotFormat) => (
  <YAxis
    tick={TICK}
    tickLine={false}
    axisLine={false}
    width={40}
    tickFormatter={format}
  />
);

export const plotTooltip = () => (
  <ChartTooltip
    cursor={{ stroke: "var(--color-plot-crosshair)", strokeWidth: 1 }}
    content={<ChartTooltipContent className="border-slate-800 bg-popover font-mono tabular-nums" />}
  />
);

/** The legend, only from two series. */
export const plotLegend = (seriesCount: number) =>
  seriesCount >= 2 ? (
    <ChartLegend
      verticalAlign="top"
      align="right"
      content={<ChartLegendContent className="justify-end pt-0 pb-3 text-xs text-slate-400" />}
    />
  ) : null;
