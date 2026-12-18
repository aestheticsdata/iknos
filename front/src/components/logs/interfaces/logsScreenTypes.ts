import type { Histogram } from "@lib/logTypes";
import type { Bounds } from "@lib/timeRange";

export type LevelHistogramProps = {
  histogram: Histogram | null;
  error: string | null;
  onSelectBucket: (bounds: Bounds) => void;
  onRetry: () => void;
};

export type LogsHeaderProps = {
  histogram: Histogram | null;
};
