import { Sparkline } from "@components/charts/kit/Sparkline";
import { AnimatedFigure } from "@components/kpi/AnimatedFigure";
import { formatPct } from "@lib/aiRunFormat";
import { formatCount } from "@lib/format";
import { formatMicros } from "@lib/spanTimeline";
import { TRACES_TEXT } from "@text/traces";

import type { RunKpisProps } from "@components/traces/runs/interfaces/runsScreenTypes";
import type { ReactNode } from "react";

const micros = (us: number | null) => (us === null ? TRACES_TEXT.none : formatMicros(us));

/** The ring's circumference at r = 15.9155, so a percentage is its own dash length. */
const RING = 100;

/**
 * The window's headline figures over every run the filters keep (IKN-131, `03-ai-runs.png`):
 * the checks gauge, runs with a runs-per-day strip, duration p95 with p50 and max, and tokens
 * split in / out.
 */
export const RunKpis = ({ kpis, runsPerDay }: RunKpisProps) => {
  const { hits, total } = kpis.checksPassed;
  const pct = total > 0 ? (hits / total) * RING : 0;
  const tokens = Math.max(1, kpis.inputTokens + kpis.outputTokens);

  return (
    <div
      className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      data-testid="run-kpis"
    >
      <Card title={TRACES_TEXT.kpiChecksTitle}>
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 36 36"
            className="size-12 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="4"
              className="stroke-ink-800"
            />
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="4"
              strokeDasharray={`${pct} ${RING - pct}`}
              className="stroke-emerald-500 transition-[stroke-dasharray] duration-500 ease-data motion-safe:animate-ring"
            />
          </svg>
          <div className="flex flex-col">
            <Value>{formatPct(kpis.checksPassed)}</Value>
            <Detail>{TRACES_TEXT.kpiChecksDetail(formatCount(hits), formatCount(total))}</Detail>
          </div>
        </div>
      </Card>
      <Card title={TRACES_TEXT.kpiRunsTitle}>
        <Value>{formatCount(kpis.runs)}</Value>
        <Sparkline
          values={runsPerDay}
          className="h-6"
        />
        <Detail>{TRACES_TEXT.kpiRunsDetail}</Detail>
      </Card>
      <Card title={TRACES_TEXT.kpiDurationTitle}>
        <Value>{micros(kpis.durationP95Us)}</Value>
        <Detail>{TRACES_TEXT.kpiDurationDetail(micros(kpis.durationP50Us), micros(kpis.durationMaxUs))}</Detail>
      </Card>
      <Card title={TRACES_TEXT.kpiTokensTitle}>
        <Value>{formatCount(kpis.tokens)}</Value>
        <div
          className="flex h-1.5 overflow-hidden rounded-full bg-ink-850"
          aria-hidden="true"
        >
          <span
            className="h-full bg-cyan-500 transition-[width] duration-500 ease-data motion-safe:animate-draw-x"
            style={{ width: `${(kpis.inputTokens / tokens) * 100}%` }}
          />
          <span
            className="h-full bg-pink-500 transition-[width] duration-500 ease-data motion-safe:animate-draw-x"
            style={{ width: `${(kpis.outputTokens / tokens) * 100}%` }}
          />
        </div>
        <Detail>{TRACES_TEXT.kpiTokensDetail(formatCount(kpis.inputTokens), formatCount(kpis.outputTokens))}</Detail>
      </Card>
    </div>
  );
};

const Card = ({ title, children }: CardProps) => (
  <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4">
    <span className="text-xs text-slate-400">{title}</span>
    {children}
  </div>
);

const Value = ({ children }: SlotProps) => (
  <span className="font-display text-2xl font-semibold text-slate-50 tabular-nums">
    {typeof children === "string" ? <AnimatedFigure text={children} /> : children}
  </span>
);

const Detail = ({ children }: SlotProps) => <span className="truncate text-xs text-slate-500">{children}</span>;

type SlotProps = { children: ReactNode };

type CardProps = SlotProps & { title: string };
