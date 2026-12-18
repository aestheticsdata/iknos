import type { ChartConfig } from "@components/ui/chart";
import type { PlotSeries } from "@lib/charts/interfaces/plotTypes";

/** shadcn's `ChartConfig` from the kit's series list, so legend and tooltip name each series. */
export const chartConfigOf = (series: readonly PlotSeries[]): ChartConfig =>
  Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]));
