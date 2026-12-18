"use client";

import { AreaPlot } from "@components/charts/kit/AreaPlot";
import { BarPlot } from "@components/charts/kit/BarPlot";
import { HBarList } from "@components/charts/kit/HBarList";
import { HeatCell } from "@components/charts/kit/HeatCell";
import { ScatterPlot } from "@components/charts/kit/ScatterPlot";
import { Sparkline } from "@components/charts/kit/Sparkline";
import { StateStrip } from "@components/charts/kit/StateStrip";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { assignSeries, stateSegments } from "@lib/charts/plot";

import type { PlotRow } from "@components/charts/kit/interfaces/kitTypes";

/** A made-up day by the hour — a workshop page has no server to ask. */
const HOURS: PlotRow[] = Array.from({ length: 24 }, (_, h) => ({
  hour: `${String(h).padStart(2, "0")}:00`,
  visitors: Math.round(20 + 18 * Math.sin(h / 3) + (h % 5) * 4),
  views: Math.round(45 + 30 * Math.sin(h / 4) + (h % 3) * 6),
  info: 30 + (h % 7) * 5,
  warn: 3 + (h % 4),
  error: h % 6 === 0 ? 6 : 1,
}));

const VISITORS = assignSeries(["visitors"], "Other").map((s) => ({ ...s, label: "Visitors" }));
const PERCENTILES = assignSeries(["visitors", "views"], "Other").map((s, i) => ({
  ...s,
  label: ["Visitors", "Page views"][i],
}));
const LEVELS = [
  { key: "info", label: "info", color: "var(--color-slate-600)" },
  { key: "warn", label: "warn", color: "var(--color-amber-500)" },
  { key: "error", label: "error", color: "var(--color-red-500)" },
];

/** Run durations in ms spread over five decades, coloured by check result. */
const RUNS = [120, 640, 1_400, 4_700, 5_800, 9_200, 29_700, 41_000, 3_330_000].map((y, i) => ({
  x: i,
  y,
  color: ["var(--color-emerald-400)", "var(--color-red-500)", "var(--color-slate-500)"][i % 3],
  label: `run ${i + 1} · ${y} ms`,
}));

const WINDOW = { from: 0, to: 24 };
const STRIP = stateSegments(
  [
    { at: 6, state: "firing" },
    { at: 9, state: "ok" },
    { at: 17, state: "firing" },
  ],
  WINDOW,
  "ok",
);

/** Theme D's chart kit (IKN-127) on demo data: one card per chart kind. */
export const ShowcaseCharts = () => (
  <div className="grid gap-4 lg:grid-cols-2">
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Area — one series</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <AreaPlot
          data={HOURS}
          xKey="hour"
          series={VISITORS}
        />
      </CardContent>
    </Card>
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Lines — two series, no area</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <AreaPlot
          data={HOURS}
          xKey="hour"
          series={PERCENTILES}
        />
      </CardContent>
    </Card>
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Stacked bars — by level</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <BarPlot
          data={HOURS}
          xKey="hour"
          series={LEVELS}
          stacked
        />
      </CardContent>
    </Card>
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Scatter — log scale</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <ScatterPlot
          points={RUNS}
          logY
          formatY={(v) => `${Number(v) / 1000} s`}
        />
      </CardContent>
    </Card>
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Horizontal bars, sparklines, state strip</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-5">
        <HBarList
          items={[
            { label: "Direct or unknown", value: 520 },
            { label: "linksdirectory.net", value: 243 },
            { label: "itinera.1991computer.com", value: 204 },
          ]}
        />
        <div className="flex items-center gap-4">
          <Sparkline values={[3, 5, 4, 8, 6, null, null, 7, 9, 12, 8]} />
          <Sparkline
            values={[2, 2, 3, 2, 9, 2, 2, 3]}
            color="var(--color-amber-500)"
          />
          <Sparkline
            values={[4, 6, 5, 9, 12, 8, 7, 11, 18, 14]}
            area
            className="h-8 w-32"
          />
        </div>
        <StateStrip
          segments={STRIP}
          colors={{ firing: "var(--color-red-500)", ok: "transparent" }}
          from={WINDOW.from}
          to={WINDOW.to}
        />
      </CardContent>
    </Card>
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Heatmap cells</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-2 px-5 font-mono text-xs">
        <HeatCell
          value={100}
          min={0}
          max={100}
        >
          100%
        </HeatCell>
        <HeatCell
          value={50}
          min={0}
          max={100}
        >
          50%
        </HeatCell>
        <HeatCell
          value={null}
          min={0}
          max={100}
        >
          not run
        </HeatCell>
      </CardContent>
    </Card>
  </div>
);
