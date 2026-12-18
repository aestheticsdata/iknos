import type { PlotSeries, StateSegment } from "@lib/charts/interfaces/plotTypes";

/** One row of a chart's data: the x value plus one number per series key. */
export type PlotRow = Record<string, number | string | null>;

/** Turns a raw axis or tooltip value into its label. */
export type PlotFormat = (value: number | string) => string;

/** The props every Cartesian kit chart shares. */
export type CartesianPlotProps = {
  data: PlotRow[];
  xKey: string;
  series: PlotSeries[];
  formatX?: PlotFormat;
  formatY?: PlotFormat;
  className?: string;
  /** A dashed horizontal line the Y axis always reaches (an alert's threshold, IKN-134). */
  threshold?: number | null;
  /** Step curve instead of monotone: for readings held between samples. */
  step?: boolean;
};

/** Bars: stacked when `stacked`, side by side otherwise. */
export type BarPlotProps = CartesianPlotProps & {
  stacked?: boolean;
  /** A click on a bar: the index of its row in `data` (the logs histogram zooms on it). */
  onSelectIndex?: (index: number) => void;
};

/** A scatter point: x, y, and the colour of its category (a status ink for runs). */
export type ScatterPoint = {
  x: number;
  y: number;
  color: string;
  label: string;
};

export type ScatterPlotProps = {
  points: ScatterPoint[];
  logY?: boolean;
  formatX?: PlotFormat;
  formatY?: PlotFormat;
  className?: string;
};

/** One row of a horizontal bar list (top sources, failed gates). */
export type HBarItem = {
  label: string;
  value: number;
  color?: string;
  /** A sentence the row says under the pointer — the count behind a share, say. */
  hint?: string;
};

export type HBarRowProps = {
  item: HBarItem;
  max: number;
  formatValue?: PlotFormat;
};

export type HBarListProps = {
  items: HBarItem[];
  formatValue?: PlotFormat;
  className?: string;
};

export type StateStripProps = {
  segments: StateSegment[];
  /** Fill per state name; a state with no entry draws in the neutral ink. */
  colors: Record<string, string>;
  from: number;
  to: number;
  className?: string;
};

export type HeatCellProps = {
  value: number | null;
  min: number;
  max: number;
  children?: React.ReactNode;
  className?: string;
};

export type SparklineProps = {
  values: (number | null)[];
  color?: string;
  area?: boolean;
  className?: string;
};

/** One choice of a chart card's series switch. */
export type SeriesOption = { value: string; label: string };

export type SeriesToggleProps = {
  value: string;
  options: SeriesOption[];
  onChange: (value: string) => void;
  label: string;
};
