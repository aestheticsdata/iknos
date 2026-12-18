import type { VersionColumn } from "@lib/interfaces/aiRunTypes";
import type { VersionMetric } from "@lib/interfaces/versionHeatmapTypes";

export type VersionHeatmapProps = {
  columns: VersionColumn[];
  metric: VersionMetric;
  selected: string | null;
  onSelect: (key: string) => void;
};

export type VersionHistoryProps = {
  columns: VersionColumn[];
};

export type SelectedCellCardProps = {
  column: VersionColumn | null;
};
