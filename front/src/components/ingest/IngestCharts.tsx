"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { formatCount } from "@lib/format";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { INGEST_TEXT } from "@text/ingest";

import type { IngestChartsProps } from "@components/ingest/interfaces/ingestScreenTypes";

const SERIES = {
  produced: { key: "produced", label: INGEST_TEXT.produced, color: "var(--color-chart-1)" },
  consumed: { key: "consumed", label: INGEST_TEXT.consumed, color: "var(--color-chart-2)" },
  lag: { key: "lag", label: INGEST_TEXT.lagSeries, color: "var(--color-chart-1)" },
};

const formatY = (value: unknown) => formatCount(Number(value));

/** Produced vs consumed and the writer's lag over 24 h (IKN-144), one 5-minute bucket per point. */
export const IngestCharts = ({ data }: IngestChartsProps) => {
  const { tz } = useZone();
  const rows = data.series.map((bucket) => ({
    at: timeLabel(Date.parse(bucket.t), data.stepMs, tz),
    produced: bucket.produced,
    consumed: bucket.consumed,
    lag: bucket.lag,
  }));
  const empty = data.series.every((bucket) => bucket.produced === null && bucket.lag === null);

  return (
    <div className="grid flex-none gap-4 xl:grid-cols-2">
      {[
        {
          title: INGEST_TEXT.producedTitle,
          unit: INGEST_TEXT.producedUnit,
          series: [SERIES.produced, SERIES.consumed],
          threshold: null,
        },
        { title: INGEST_TEXT.lagTitle, unit: INGEST_TEXT.lagUnit, series: [SERIES.lag], threshold: data.lagAlert },
      ].map((chart) => (
        <section
          key={chart.title}
          data-testid="ingest-chart"
          className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4"
        >
          <h2 className="flex items-baseline gap-1.5 text-sm font-medium text-slate-200">
            {chart.title}
            <span className="font-mono text-micro text-slate-500">{chart.unit}</span>
          </h2>
          {empty ? (
            <p className="grid h-44 animate-fade place-items-center text-xs text-slate-500">
              {INGEST_TEXT.historyEmpty}
            </p>
          ) : (
            <AreaPlot
              className="h-44"
              data={rows}
              xKey="at"
              series={chart.series}
              formatY={formatY}
              threshold={chart.threshold}
            />
          )}
        </section>
      ))}
    </div>
  );
};
