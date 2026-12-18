"use client";

import { BarPlot } from "@components/charts/kit/BarPlot";
import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { formatCount } from "@lib/format";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ISSUES_TEXT } from "@text/issues";

import type { IssueOccurrencesProps } from "@components/issues/interfaces/issuesScreenTypes";

const SERIES = [{ key: "count", label: ISSUES_TEXT.eventsLabel, color: "var(--color-red-500)" }];

/** Occurrences over 48 h as solid bars, with the peak and the average beside the title (IKN-133). */
export const IssueOccurrences = ({ series, error }: IssueOccurrencesProps) => {
  const { tz } = useZone();

  if (series === null) {
    return error ? <p className="text-xs text-slate-500">{error}</p> : <ChartSkeleton className="h-24" />;
  }

  const peak = Math.max(0, ...series.counts);
  const avg = series.counts.length > 0 ? series.counts.reduce((a, b) => a + b, 0) / series.counts.length : 0;
  const from = Date.parse(series.from);

  return (
    <section
      className="flex flex-col gap-2"
      data-testid="issue-occurrences"
    >
      <header className="flex items-baseline justify-between text-xs">
        <span className="text-slate-400">{ISSUES_TEXT.occurrences}</span>
        <span className="font-mono text-slate-300 tabular-nums">
          {ISSUES_TEXT.peakAvg(formatCount(peak), avg.toFixed(1))}
        </span>
      </header>
      <BarPlot
        className="h-24"
        data={series.counts.map((count, i) => ({
          at: timeLabel(from + i * series.bucketMs, series.bucketMs, tz),
          count,
        }))}
        xKey="at"
        series={SERIES}
      />
    </section>
  );
};
