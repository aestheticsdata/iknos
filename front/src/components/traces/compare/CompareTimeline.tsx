import { SIDE } from "@components/traces/compare/interfaces/compareScreenTypes";
import { SIDE_INK } from "@components/traces/compare/sideInk";
import { timelineBars } from "@lib/compareRuns";
import { COMPARE_BAR } from "@lib/interfaces/compareRunsTypes";
import { formatMicros } from "@lib/spanTimeline";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

import type { CompareTimelineProps, Side } from "@components/traces/compare/interfaces/compareScreenTypes";
import type { CompareBarKind } from "@lib/interfaces/compareRunsTypes";

/** Row order of the bar kinds inside one side. */
const KINDS: CompareBarKind[] = [COMPARE_BAR.step, COMPARE_BAR.waiting, COMPARE_BAR.model];

/**
 * Both runs on one axis, 0 → the longer run (IKN-139): per side a step row, a waiting row (hatched)
 * when the first model call started late, and the model calls. Scrolls sideways under 768 px.
 */
export const CompareTimeline = ({ pair }: CompareTimelineProps) => {
  const sides = [SIDE.a, SIDE.b].map((side) => ({ side, bars: timelineBars(pair[side]) }));
  const axisUs = Math.max(1, pair.a.root.durationUs, pair.b.root.durationUs);

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="compare-timeline"
    >
      <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.compareTimeline}</h2>
      <div className="ik-scroll-x overflow-x-auto">
        <div className="flex min-w-2xl flex-col gap-1.5">
          {sides.flatMap(({ side, bars }) =>
            KINDS.filter((kind) => bars.some((bar) => bar.kind === kind)).map((kind) => (
              <div
                key={`${side}-${kind}`}
                className="grid grid-cols-timeline items-center gap-3"
              >
                <span className="truncate text-xs text-slate-400">
                  {TRACES_TEXT.compareSide[side]} · {TRACES_TEXT.compareBars[kind]}
                </span>
                <div className="relative h-4 rounded-sm bg-ink-850">
                  {bars
                    .filter((bar) => bar.kind === kind)
                    .map((bar) => (
                      <Bar
                        key={`${bar.fromUs}-${bar.toUs}`}
                        side={side}
                        kind={kind}
                        left={(bar.fromUs / axisUs) * 100}
                        width={((bar.toUs - bar.fromUs) / axisUs) * 100}
                      />
                    ))}
                </div>
              </div>
            )),
          )}
          <div className="grid grid-cols-timeline gap-3 font-mono text-micro text-slate-500">
            <span />
            <span className="flex justify-between">
              <span>0</span>
              <span>{formatMicros(axisUs)}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

const Bar = ({ side, kind, left, width }: BarProps) => (
  <span
    className={cn(
      "absolute inset-y-0.5 min-w-0.5 rounded-xs",
      kind === COMPARE_BAR.waiting && "bg-hatched opacity-70",
      kind === COMPARE_BAR.step && "opacity-35",
    )}
    style={{
      left: `${left}%`,
      width: `${width}%`,
      backgroundColor: kind === COMPARE_BAR.waiting ? undefined : SIDE_INK[side],
      color: SIDE_INK[side],
    }}
  />
);

type BarProps = {
  side: Side;
  kind: CompareBarKind;
  left: number;
  width: number;
};
