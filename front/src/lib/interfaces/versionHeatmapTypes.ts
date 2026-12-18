import type { VersionColumn } from "@lib/interfaces/aiRunTypes";

/** What the versions heatmap colours by (IKN-136). */
export const VERSION_METRIC = {
  passRate: "passRate",
  p95: "p95",
  tokens: "tokens",
  runs: "runs",
} as const;

export type VersionMetric = (typeof VERSION_METRIC)[keyof typeof VERSION_METRIC];

/** One prompt × model cell: its column, the metric's value, and its opacity in [0, 1]. */
export type HeatCellValue = {
  column: VersionColumn;
  value: number | null;
  /** `null` when the metric has no value here ("no checks"). */
  intensity: number | null;
};

export type VersionHeatmap = {
  prompts: string[];
  models: string[];
  /** Keyed `prompt model`; a missing key is a pair never run. */
  cells: Map<string, HeatCellValue>;
};

/** A prompt or model change, in the order they first ran. */
export type VersionChange = {
  atUs: number;
  version: string;
  model: string;
  /** What changed against the previous pair. */
  changed: { prompt: boolean; model: boolean };
};
