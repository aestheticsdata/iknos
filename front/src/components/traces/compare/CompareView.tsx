"use client";

import { SeriesToggle } from "@components/charts/kit/SeriesToggle";
import { PolledState } from "@components/states/PolledState";
import { SIDE } from "@components/traces/compare/interfaces/compareScreenTypes";
import { Button } from "@components/ui/button";
import { attemptsOf, defaultPair, subtreeOf, summarise } from "@lib/compareRuns";
import { useCompareParams } from "@lib/compareState";
import { COMPARE_MODE } from "@lib/interfaces/compareRunsTypes";
import { useRunDetail } from "@lib/useAiRuns";
import { TRACES_TEXT } from "@text/traces";
import { ArrowLeftRight } from "lucide-react";
import { CompareTable } from "./CompareTable";
import { CompareTimeline } from "./CompareTimeline";
import { OutputsCard } from "./OutputsCard";
import { SideCard } from "./SideCard";

import type { CompareBodyProps, ComparePair } from "@components/traces/compare/interfaces/compareScreenTypes";
import type { CompareMode, CompareSide } from "@lib/interfaces/compareRunsTypes";
import type { TraceDetail } from "@lib/interfaces/traceSpanTypes";

const MODE_OPTIONS = Object.values(COMPARE_MODE).map((value) => ({ value, label: TRACES_TEXT.compareModes[value] }));

/** A whole trace as a side: its root span and every span. */
const wholeTrace = (detail: TraceDetail | null): CompareSide | null => {
  const root = detail?.spans.find((span) => span.parentSpanId === null);
  return root === undefined || detail === null ? null : { root, spans: detail.spans };
};

/**
 * Compare two runs (IKN-139, `08-compare-runs.png`): two attempts of one trace — one trace read —
 * or two whole traces — two reads. The URL carries mode, trace, A and B; Swap exchanges A and B.
 */
export const CompareView = () => {
  const [params, setParams] = useCompareParams();
  const attempts = params.mode === COMPARE_MODE.attempts;
  const traceRead = useRunDetail(attempts ? (params.trace ?? params.a) : params.a);
  const otherRead = useRunDetail(attempts ? null : params.b);

  let pair: ComparePair | null = null;
  if (attempts && traceRead.data !== null) {
    const spans = traceRead.data.spans;
    const chosen = params.trace && params.a && params.b ? ([params.a, params.b] as const) : defaultPair(spans);
    const a = chosen && subtreeOf(spans, chosen[0]);
    const b = chosen && subtreeOf(spans, chosen[1]);
    pair = a && b ? { a, b } : null;
  } else if (!attempts) {
    const a = wholeTrace(traceRead.data);
    const b = wholeTrace(otherRead.data);
    pair = a && b ? { a, b } : null;
  }

  const loading = traceRead.data === null || (!attempts && otherRead.data === null);
  const missing = attempts ? params.a === null && params.trace === null : params.a === null || params.b === null;
  const attemptCount = attempts && traceRead.data !== null ? attemptsOf(traceRead.data.spans).length : 0;

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="compare-view"
    >
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{TRACES_TEXT.compareTitle2}</h1>
        <SeriesToggle
          value={params.mode}
          options={MODE_OPTIONS}
          onChange={(mode) => void setParams({ mode: mode as CompareMode })}
          label={TRACES_TEXT.compareModeLabel}
        />
        <Button
          variant="outline"
          size="sm"
          className="ml-auto border-ink-800 text-xs"
          disabled={pair === null}
          onClick={() => {
            if (pair === null) return;
            const [a, b] = attempts ? [pair.b.root.spanId, pair.a.root.spanId] : [params.b, params.a];
            void setParams({ a, b, trace: attempts ? (params.trace ?? params.a) : params.trace });
          }}
          data-testid="compare-swap"
        >
          <ArrowLeftRight aria-hidden="true" />
          {TRACES_TEXT.compareSwap}
        </Button>
      </header>

      {missing ? (
        <p className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
          {TRACES_TEXT.comparePickTraces}
        </p>
      ) : loading ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={traceRead.data === null ? traceRead : otherRead} />
        </section>
      ) : pair === null ? (
        <p className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
          {attempts && attemptCount < 2 ? TRACES_TEXT.comparePickAttempts : TRACES_TEXT.comparePickTraces}
        </p>
      ) : (
        <CompareBody pair={pair} />
      )}
    </div>
  );
};

const CompareBody = ({ pair }: CompareBodyProps) => {
  const a = summarise(pair.a);
  const b = summarise(pair.b);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <SideCard
          side={SIDE.a}
          summary={a}
        />
        <SideCard
          side={SIDE.b}
          summary={b}
        />
      </div>
      <CompareTimeline pair={pair} />
      <CompareTable
        a={a}
        b={b}
      />
      <OutputsCard
        a={a}
        b={b}
      />
    </>
  );
};
