import { PIPELINE_TONE } from "@components/ingest/interfaces/ingestScreenTypes";
import { AnimatedFigure } from "@components/kpi/AnimatedFigure";
import { cn } from "@lib/utils";
import { ChevronRight } from "lucide-react";

import type { PipelineCardProps } from "@components/ingest/interfaces/ingestScreenTypes";

const VALUE_TONE = {
  [PIPELINE_TONE.ok]: "text-slate-50",
  [PIPELINE_TONE.warn]: "text-amber-300",
  [PIPELINE_TONE.bad]: "text-red-400",
} as const;

/** One step of the pipeline (IKN-144): label, figure, detail line, and the rate on its way out. */
export const PipelineCard = ({ label, value, detail, rate, tone = PIPELINE_TONE.ok }: PipelineCardProps) => (
  <div
    className="relative flex min-w-0 flex-col gap-1 rounded-xl border border-ink-800 bg-ink-900 p-4"
    data-testid="pipeline-card"
  >
    <span className="font-mono text-micro tracking-wider text-slate-500 uppercase">{label}</span>
    <span
      className={cn("font-display text-xl font-semibold tabular-nums transition-colors duration-200", VALUE_TONE[tone])}
    >
      <AnimatedFigure text={value} />
    </span>
    <span className="truncate font-mono text-micro text-slate-400">{detail}</span>
    {rate !== null ? (
      <span className="absolute top-1/2 -right-3 z-10 hidden -translate-y-1/2 items-center rounded-full border border-ink-800 bg-ink-950 py-0.5 pr-1 pl-2 font-mono text-micro text-cyan-400 tabular-nums lg:flex">
        {rate}
        <ChevronRight
          className="size-3"
          aria-hidden="true"
        />
      </span>
    ) : null}
  </div>
);
