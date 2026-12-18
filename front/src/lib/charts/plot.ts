import type { HeatScale, PlotSeries, StateChange, StateSegment, StripWindow } from "@lib/charts/interfaces/plotTypes";

/**
 * Theme D's plot rules (IKN-127, `docs/design/theme-d/README.md` §6), as numbers the Recharts kit
 * reads — kept here so a rule is one edit and has a test, not a literal in every chart.
 */
export const PLOT = {
  /** Line and area strokes. Never thicker. */
  strokeWidth: 1.25,
  /**
   * Area fill: one hue fading to transparent at the baseline. The gradient spans the area's own box,
   * so its top is the tallest spike; on spiky traffic most of the area lies in the bottom tenth,
   * where a straight 0.2 → 0 fade had already reached nothing. A middle stop keeps it visible there.
   */
  areaTopOpacity: 0.35,
  areaMidOpacity: 0.12,
  areaMidOffset: "70%",
  /** Bars: 1 px rounding on the top corners only. */
  barRadius: [1, 1, 0, 0] as [number, number, number, number],
  /** Gap between bars, in px. */
  barGap: 2,
  /** Scatter points: 10 px across, ringed in ink-900. */
  dotRadius: 5,
  dotRing: 2,
  /** Axis ticks, mono. */
  tickSize: 10,
  /** Heatmap cells never fade below this, so a low value is still a cell and not "not run". */
  heatFloor: 0.12,
} as const;

/** The categorical palette, in its fixed order. Status inks are never series colours. */
export const SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
] as const;

/** What a fifth series and beyond collapse into. */
export const OTHER = { key: "other", color: "var(--color-plot-neutral)" } as const;

/**
 * Colours for a set of entities, in the order they are listed — which the caller keeps stable (by
 * name, not by rank), so an entity keeps its colour when its rank changes. Past four, the rest are
 * one "Other" series.
 */
export const assignSeries = (keys: readonly string[], otherLabel: string): PlotSeries[] => {
  const named = keys.slice(0, SERIES_COLORS.length).map((key, i) => ({ key, label: key, color: SERIES_COLORS[i] }));
  return keys.length > SERIES_COLORS.length
    ? [...named, { key: OTHER.key, label: otherLabel, color: OTHER.color }]
    : named;
};

/** One data row with the series beyond the first four summed into `other`. */
export const foldOther = (row: Record<string, number>, kept: readonly string[]): Record<string, number> => {
  const folded: Record<string, number> = {};
  let other = 0;
  for (const [key, value] of Object.entries(row)) {
    if (kept.includes(key)) folded[key] = value;
    else other += value;
  }
  if (other > 0) folded[OTHER.key] = other;
  return folded;
};

/** A heatmap cell's opacity: proportional to the value, never below the floor. */
export const heatOpacity = (value: number, scale: HeatScale) => {
  const span = scale.max - scale.min;
  const share = span > 0 ? (value - scale.min) / span : 1;
  return PLOT.heatFloor + (1 - PLOT.heatFloor) * Math.min(1, Math.max(0, share));
};

/**
 * A state strip's segments: each change holds until the next one, clipped to the window. Changes
 * before the window set the state it opens in; with none, the strip starts in `initial`.
 */
export const stateSegments = (
  changes: readonly StateChange[],
  window: StripWindow,
  initial: string,
): StateSegment[] => {
  const sorted = [...changes].sort((a, b) => a.at - b.at);
  let state = initial;
  for (const change of sorted) if (change.at <= window.from) state = change.state;

  const segments: StateSegment[] = [];
  let start = window.from;
  for (const change of sorted) {
    if (change.at <= window.from || change.at >= window.to) continue;
    if (change.state === state) continue;
    segments.push({ start, end: change.at, state });
    start = change.at;
    state = change.state;
  }
  segments.push({ start, end: window.to, state });
  return segments;
};

/** Ticks for a log scale: every power of ten from below `min` to above `max`. */
export const logTicks = (min: number, max: number) => {
  if (min <= 0 || max <= 0 || max < min) return [];
  const ticks: number[] = [];
  for (let exp = Math.floor(Math.log10(min)); exp <= Math.ceil(Math.log10(max)); exp++) ticks.push(10 ** exp);
  return ticks;
};
