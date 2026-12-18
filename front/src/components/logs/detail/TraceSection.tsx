"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { Button } from "@components/ui/button";
import { useLogQueryState } from "@lib/logQuery";
import { useTrace } from "@lib/useTrace";
import { cn } from "@lib/utils";
import { LOGS_TEXT } from "@text/logs";
import { ArrowRight } from "lucide-react";

import type { TraceSectionProps } from "@components/logs/detail/interfaces/detailTypes";

/** The mini waterfall shows this many lines; the full trace is one click away. */
const MINI_SPANS = 6;

/**
 * The trace a line belongs to, in small (IKN-129): its first six lines on one time axis, each bar
 * starting when the line was logged and as long as the request it reports. The button opens the
 * full waterfall.
 */
export const TraceSection = ({ traceId, onOpenTrace }: TraceSectionProps) => {
  const { state } = useLogQueryState();
  const { trace, loading, error } = useTrace(traceId, state);
  const rows = (trace?.rows ?? []).slice(0, MINI_SPANS);
  const start = rows.length > 0 ? Math.min(...rows.map((r) => Date.parse(r.ts))) : 0;
  const end = rows.length > 0 ? Math.max(...rows.map((r) => Date.parse(r.ts) + (r.durationMs ?? 0))) : 1;
  const span = Math.max(1, end - start);

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-ink-800 bg-ink-900 p-3">
      <header className="flex items-baseline justify-between text-xs">
        <span className="text-slate-300">{LOGS_TEXT.traceSection}</span>
        {trace ? (
          <span className="font-mono text-micro text-slate-500">
            {LOGS_TEXT.traceSpans(rows.length, trace.rows.length)}
          </span>
        ) : null}
      </header>
      {loading ? (
        <LoadingNote>{LOGS_TEXT.loading}</LoadingNote>
      ) : error ? (
        <span className="text-xs text-red-400">{error}</span>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((row) => {
            const left = ((Date.parse(row.ts) - start) / span) * 100;
            const width = Math.max(1.5, ((row.durationMs ?? 0) / span) * 100);
            return (
              <li
                key={row.id}
                className="grid grid-cols-[7rem_1fr] items-center gap-2 font-mono text-micro"
              >
                <span className="truncate text-slate-400">{row.route ?? row.service}</span>
                <span className="relative h-2 rounded-xs bg-ink-850">
                  <span
                    className={cn(
                      "absolute inset-y-0 rounded-xs transition-[left,width] duration-500 ease-data motion-safe:animate-draw-x",
                      row.level >= 50 ? "bg-red-500" : "bg-cyan-600",
                    )}
                    style={{ left: `${Math.min(left, 98.5)}%`, width: `${Math.min(width, 100 - left)}%` }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Button
        size="sm"
        className="mt-1 w-full"
        onClick={() => onOpenTrace(traceId)}
        data-testid="open-trace-waterfall"
      >
        {LOGS_TEXT.openTraceWaterfall}
        <ArrowRight aria-hidden="true" />
      </Button>
    </section>
  );
};
