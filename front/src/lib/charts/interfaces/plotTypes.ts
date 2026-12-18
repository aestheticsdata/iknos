/** Theme D plot contracts (IKN-127) — shared by `lib/charts/plot.ts` and `components/charts/kit/`. */

/** A series as a chart draws it: the data key, the legend label and the colour it is given. */
export type PlotSeries = {
  key: string;
  label: string;
  color: string;
};

/** One stretch of a state strip, in the same unit as the strip's `from` / `to` (ms since epoch). */
export type StateSegment = {
  start: number;
  end: number;
  state: string;
};

/** A change of state at an instant: the strip holds `state` from `at` until the next change. */
export type StateChange = {
  at: number;
  state: string;
};

/** The window a state strip covers. */
export type StripWindow = {
  from: number;
  to: number;
};

/** A heatmap scale: the value range the single cyan hue is spread over. */
export type HeatScale = {
  min: number;
  max: number;
};
