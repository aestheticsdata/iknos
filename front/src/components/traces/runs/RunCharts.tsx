"use client";

import { ScatterPlot } from "@components/charts/kit/ScatterPlot";
import { formatCount } from "@lib/format";
import { formatMicros } from "@lib/spanTimeline";
import { timeOfDay } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { TRACES_TEXT } from "@text/traces";
import { CHECK_FILL } from "./checkInk";

import type { RunChartsProps } from "@components/traces/runs/interfaces/runsScreenTypes";
import type { ServiceRunCount } from "@lib/interfaces/aiRunTypes";
import type { ReactNode } from "react";

const SEGMENTS = [
  { key: "passed", label: TRACES_TEXT.legendPassed, className: "bg-emerald-500" },
  { key: "failed", label: TRACES_TEXT.legendFailed, className: "bg-red-500" },
  { key: "none", label: TRACES_TEXT.legendNone, className: "bg-slate-500" },
] as const;

const total = (row: ServiceRunCount) => row.passed + row.failed + row.none;

/**
 * The run list's two charts over every filtered run (IKN-131): runs by service as stacked
 * passed / failed / no-checks bars, and duration per run on a log scale, one dot per run coloured
 * by its checks.
 */
export const RunCharts = ({ charts }: RunChartsProps) => {
  const { tz } = useZone();
  const busiest = Math.max(1, ...charts.byService.map(total));

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
      <ChartCard
        title={TRACES_TEXT.byServiceTitle}
        className="lg:col-span-2"
      >
        <ul className="flex flex-col gap-3">
          {charts.byService.map((row) => (
            <li
              key={row.service}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate font-mono text-slate-300">{row.service}</span>
                <span className="font-mono text-slate-200 tabular-nums">{formatCount(total(row))}</span>
              </div>
              <div
                className="flex h-1.5 overflow-hidden rounded-full"
                style={{ width: `${(total(row) / busiest) * 100}%` }}
                aria-hidden="true"
              >
                {SEGMENTS.map((segment) => (
                  <span
                    key={segment.key}
                    className={`h-full transition-[width] duration-500 ease-data motion-safe:animate-draw-x ${segment.className}`}
                    style={{ width: `${(row[segment.key] / Math.max(1, total(row))) * 100}%` }}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
        <Legend />
      </ChartCard>
      <ChartCard
        title={TRACES_TEXT.scatterTitle}
        note={charts.pointsCapped ? TRACES_TEXT.scatterCapped(charts.points.length) : undefined}
        className="lg:col-span-3"
      >
        {/* Wider than a phone on purpose: under 768 px the dots keep their spacing and the card scrolls. */}
        <div className="ik-scroll-x overflow-x-auto">
          <ScatterPlot
            className="min-w-xl"
            logY
            points={charts.points.map((point) => ({
              x: point.startUs / 1000,
              y: Math.max(1, point.durationUs / 1000),
              color: CHECK_FILL[point.checks],
              label: TRACES_TEXT.scatterTooltip(
                point.service,
                point.traceId.slice(0, 8),
                formatMicros(point.durationUs),
                TRACES_TEXT.checks[point.checks],
              ),
            }))}
            formatX={(value) => timeOfDay(new Date(Number(value)).toISOString(), tz)}
            formatY={(value) => formatMicros(Number(value) * 1000)}
          />
        </div>
        <Legend />
      </ChartCard>
    </div>
  );
};

const Legend = () => (
  <ul className="flex gap-4 text-xs text-slate-400">
    {SEGMENTS.map((segment) => (
      <li
        key={segment.key}
        className="flex items-center gap-1.5"
      >
        <span className={`size-2 rounded-full ${segment.className}`} />
        {segment.label}
      </li>
    ))}
  </ul>
);

const ChartCard = ({ title, note, className, children }: ChartCardProps) => (
  <section className={`flex min-w-0 flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4 ${className ?? ""}`}>
    <header className="flex items-baseline justify-between gap-2">
      <h2 className="font-display text-sm font-semibold text-slate-100">{title}</h2>
      {note ? <span className="text-xs text-slate-500">{note}</span> : null}
    </header>
    {children}
  </section>
);

type ChartCardProps = {
  title: string;
  note?: string;
  className?: string;
  children: ReactNode;
};
