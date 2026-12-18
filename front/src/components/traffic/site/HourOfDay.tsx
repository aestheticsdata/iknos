"use client";

import { BarPlot } from "@components/charts/kit/BarPlot";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";

/** Page views, in the views colour the site chart gives them. */
const SERIES = [{ key: "views", label: TRAFFIC_TEXT.pageViews, color: "var(--color-chart-3)" }];

/**
 * Human page views by hour of day, midnight first, on the reader's clock: a count per bucket, so
 * bars, on the chart kit's `BarPlot`. No bucket is in progress here. Every bar sums the same hour
 * across the range.
 */
export const HourOfDay = ({ hours }: HourOfDayProps) => (
  <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
    <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
      <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.hourOfDay}</CardTitle>
    </CardHeader>
    <CardContent
      className="p-3"
      role="img"
      aria-label={TRAFFIC_TEXT.hourOfDayLabel}
    >
      <BarPlot
        className="h-32"
        data={hours.map((views, hour) => ({ hour: String(hour).padStart(2, "0"), views }))}
        xKey="hour"
        series={SERIES}
        formatY={(value) => formatCount(Number(value))}
      />
    </CardContent>
  </Card>
);

type HourOfDayProps = {
  hours: number[];
};
