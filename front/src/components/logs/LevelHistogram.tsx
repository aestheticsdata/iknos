"use client";

import { BarPlot } from "@components/charts/kit/BarPlot";
import { LEVEL_INK } from "@components/logs/levelInk";
import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { ErrorState } from "@components/states/ErrorState";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { LOGS_TEXT } from "@text/logs";

import type { LevelHistogramProps } from "@components/logs/interfaces/logsScreenTypes";

/** Bottom to top: the quiet level under the loud ones, so errors sit on top where the eye lands. */
const SERIES = [
  { key: "info", label: "info", color: LEVEL_INK.info.fill },
  { key: "warn", label: "warn", color: LEVEL_INK.warn.fill },
  { key: "error", label: "error", color: LEVEL_INK.error.fill },
];

/**
 * Events per interval, stacked by level (IKN-129, `01-logs.png`): solid bars, crosshair tooltip.
 * A click on a bar pins the window to that interval, as the old histogram's bucket click did.
 */
export const LevelHistogram = ({ histogram, error, onSelectBucket, onRetry }: LevelHistogramProps) => {
  const { tz } = useZone();

  if (error) {
    return (
      <ErrorState
        title={error}
        onRetry={onRetry}
        retryLabel={LOGS_TEXT.retry}
        copyLabel={LOGS_TEXT.copyError}
        detail={error}
        className="p-4"
      />
    );
  }
  if (histogram === null) return <ChartSkeleton className="p-4" />;

  const { bucketMs } = histogram;
  const data = histogram.buckets.map((b) => ({
    at: timeLabel(Date.parse(b.t), bucketMs, tz),
    info: b.info,
    warn: b.warn,
    error: b.error,
  }));

  return (
    <BarPlot
      data={data}
      xKey="at"
      series={SERIES}
      stacked
      className="h-36"
      onSelectIndex={(index) => {
        const bucket = histogram.buckets[index];
        if (!bucket) return;
        const from = Date.parse(bucket.t);
        onSelectBucket({ from: new Date(from).toISOString(), to: new Date(from + bucketMs).toISOString() });
      }}
      formatX={(value) => String(value)}
    />
  );
};
