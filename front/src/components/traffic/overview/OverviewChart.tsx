"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { HBarList } from "@components/charts/kit/HBarList";
import { SeriesToggle } from "@components/charts/kit/SeriesToggle";
import { formatCount } from "@lib/format";
import { BUCKET_MS } from "@lib/trafficFormat";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { TRAFFIC_TEXT } from "@text/traffic";
import { useState } from "react";
import { OVERVIEW_VIEW, OVERVIEW_VIEW_OPTIONS } from "./overviewViews";

import type { OverviewChartProps } from "@components/traffic/interfaces/trafficViewTypes";

const SERIES = {
  [OVERVIEW_VIEW.visitors]: { key: "visitorDays", label: TRAFFIC_TEXT.viewVisitors, color: "var(--color-chart-1)" },
  [OVERVIEW_VIEW.pageViews]: { key: "pageViews", label: TRAFFIC_TEXT.viewPageViews, color: "var(--color-chart-3)" },
};

/** Every site's visitors or page views over the period, or the top outside sources (IKN-130). */
export const OverviewChart = ({ overview }: OverviewChartProps) => {
  const { tz } = useZone();
  const [view, setView] = useState<string>(OVERVIEW_VIEW.visitors);
  const bucketMs = BUCKET_MS[overview.bucket];

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-slate-100">
          {view === OVERVIEW_VIEW.sources ? TRAFFIC_TEXT.topSourcesTitle : TRAFFIC_TEXT.overTimeTitle}
        </h2>
        <SeriesToggle
          value={view}
          options={OVERVIEW_VIEW_OPTIONS}
          onChange={setView}
          label={TRAFFIC_TEXT.viewSwitch}
        />
      </header>
      {view === OVERVIEW_VIEW.sources ? (
        overview.topSources.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{TRAFFIC_TEXT.noSources}</p>
        ) : (
          <HBarList
            className="animate-fade"
            items={overview.topSources.map((source) => ({ label: source.name, value: source.visitorDays }))}
            formatValue={(value) => formatCount(Number(value))}
          />
        )
      ) : (
        <AreaPlot
          className="h-56 animate-fade"
          data={overview.series.map((point) => ({
            at: timeLabel(Date.parse(point.t), bucketMs, tz),
            visitorDays: point.visitorDays,
            pageViews: point.pageViews,
          }))}
          xKey="at"
          series={[SERIES[view === OVERVIEW_VIEW.pageViews ? OVERVIEW_VIEW.pageViews : OVERVIEW_VIEW.visitors]]}
          formatY={(value) => formatCount(Number(value))}
        />
      )}
    </section>
  );
};
