"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { BarPlot } from "@components/charts/kit/BarPlot";
import { SeriesToggle } from "@components/charts/kit/SeriesToggle";
import { formatCount } from "@lib/format";
import { BUCKET_MS } from "@lib/trafficFormat";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { TRAFFIC_TEXT } from "@text/traffic";
import { useState } from "react";
import { SITE_VIEW, SITE_VIEW_OPTIONS } from "../overview/overviewViews";

import type { SiteChartProps } from "@components/traffic/interfaces/trafficViewTypes";

const HUMANS = { key: "visitorDays", label: TRAFFIC_TEXT.seriesHumans, color: "var(--color-chart-1)" };
const BOTS = { key: "botRequests", label: TRAFFIC_TEXT.seriesBots, color: "var(--color-amber-500)" };
const VIEWS = { key: "pageViews", label: TRAFFIC_TEXT.viewPageViews, color: "var(--color-chart-3)" };

/**
 * Visitors per bucket as bars stacked humans / bots, page views as an area, or humans alone
 * (IKN-130). Bots are counted in requests — a crawler has no visit to count.
 */
export const SiteChart = ({ traffic }: SiteChartProps) => {
  const { tz } = useZone();
  const [view, setView] = useState<string>(SITE_VIEW.visitors);
  const bucketMs = BUCKET_MS[traffic.bucket];
  const data = traffic.series.map((point) => ({
    at: timeLabel(Date.parse(point.t), bucketMs, tz),
    visitorDays: point.visitorDays,
    pageViews: point.pageViews,
    botRequests: point.available ? (point.botRequests ?? 0) + (point.scannerRequests ?? 0) : null,
  }));
  const formatY = (value: number | string) => formatCount(Number(value));

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-slate-100">{TRAFFIC_TEXT.overTimeTitle}</h2>
        <SeriesToggle
          value={view}
          options={SITE_VIEW_OPTIONS}
          onChange={setView}
          label={TRAFFIC_TEXT.viewSwitch}
        />
      </header>
      {view === SITE_VIEW.pageViews ? (
        <AreaPlot
          className="h-56 animate-fade"
          data={data}
          xKey="at"
          series={[VIEWS]}
          formatY={formatY}
        />
      ) : (
        <BarPlot
          className="h-56 animate-fade"
          data={data}
          xKey="at"
          series={view === SITE_VIEW.humansOnly ? [HUMANS] : [HUMANS, BOTS]}
          stacked
          formatY={formatY}
        />
      )}
    </section>
  );
};
