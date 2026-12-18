import { TIME_PART } from "@lib/interfaces/runTimeTypes";
import { timeSplit } from "@lib/runTime";
import { attrNumber, OFFICINA } from "@lib/spanKind";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

const PART_INK = {
  [TIME_PART.load]: "bg-slate-500",
  [TIME_PART.firstToken]: "bg-amber-500",
  [TIME_PART.generation]: "bg-cyan-500",
};

const ms = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`);

/**
 * A model call's time split and throughput (IKN-132), from the span's own attributes. A call that
 * carries no first-token time has no split, and the block is not drawn (ANSWERS §13).
 */
export const TimeSplit = ({ span }: TimeSplitProps) => {
  const segments = timeSplit(span);
  if (segments === null) return null;
  const total = segments.reduce((sum, segment) => sum + segment.ms, 0) || 1;
  const throughput = attrNumber(span, OFFICINA.tokensPerSecond);

  return (
    <section
      className="flex flex-col gap-2 border-b border-ink-800 py-3"
      data-testid="span-time-split"
    >
      <header className="flex items-baseline justify-between text-xs">
        <span className="text-slate-400">{TRACES_TEXT.timeSplitTitle}</span>
        {throughput !== null ? (
          <span className="font-mono text-slate-300 tabular-nums">
            {TRACES_TEXT.spanThroughput(throughput.toFixed(1))}
          </span>
        ) : null}
      </header>
      <div
        className="flex h-2 overflow-hidden rounded-full bg-ink-850"
        aria-hidden="true"
      >
        {segments.map((segment) => (
          <span
            key={segment.part}
            className={cn(
              "h-full transition-[width] duration-500 ease-data motion-safe:animate-draw-x",
              PART_INK[segment.part],
            )}
            style={{ width: `${(segment.ms / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        {segments.map((segment) => (
          <li
            key={segment.part}
            className="flex items-center gap-1.5"
          >
            <span className={cn("size-2 rounded-full", PART_INK[segment.part])} />
            {TRACES_TEXT.timePart[segment.part]}
            <span className="font-mono text-slate-200 tabular-nums">{ms(segment.ms)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

type TimeSplitProps = {
  span: SpanRow;
};
