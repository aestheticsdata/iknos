import { VERSION_METRIC } from "@lib/interfaces/versionHeatmapTypes";

import type { VersionColumn } from "@lib/interfaces/aiRunTypes";
import type { VersionChange, VersionHeatmap, VersionMetric } from "@lib/interfaces/versionHeatmapTypes";

/** The metric's raw value for one column; `null` when it was never measured. */
export const metricValue = (column: VersionColumn, metric: VersionMetric): number | null => {
  switch (metric) {
    case VERSION_METRIC.passRate:
      return column.checksPassed.total > 0 ? (column.checksPassed.hits / column.checksPassed.total) * 100 : null;
    case VERSION_METRIC.p95:
      return column.latencyP95Us.value;
    case VERSION_METRIC.tokens:
      return column.tokensPerRun.value;
    case VERSION_METRIC.runs:
      return column.runs;
  }
};

export const heatKey = (prompt: string, model: string) => `${prompt} ${model}`;

/**
 * The prompt × model grid (IKN-136). Pass rate maps 0–100 % to opacity directly; the other
 * metrics scale to the grid's own maximum. Prompts in the order they first ran, models likewise.
 */
export const buildHeatmap = (columns: VersionColumn[], metric: VersionMetric): VersionHeatmap => {
  const ordered = [...columns].sort((a, b) => a.firstUs - b.firstUs);
  const prompts = [...new Set(ordered.map((column) => column.version))];
  const models = [...new Set(ordered.map((column) => column.model))];
  const values = ordered.map((column) => metricValue(column, metric));
  const max = metric === VERSION_METRIC.passRate ? 100 : Math.max(0, ...values.map((value) => value ?? 0));

  const cells = new Map(
    ordered.map((column, i) => {
      const value = values[i];
      return [
        heatKey(column.version, column.model),
        { column, value, intensity: value === null ? null : max > 0 ? value / max : 0 },
      ];
    }),
  );
  return { prompts, models, cells };
};

/** Each time the prompt version or the model changed, oldest first (the version history). */
export const versionChanges = (columns: VersionColumn[]): VersionChange[] => {
  const ordered = [...columns].sort((a, b) => a.firstUs - b.firstUs);
  return ordered.map((column, i) => {
    const before = ordered[i - 1];
    return {
      atUs: column.firstUs,
      version: column.version,
      model: column.model,
      changed: {
        prompt: before === undefined || before.version !== column.version,
        model: before === undefined || before.model !== column.model,
      },
    };
  });
};
