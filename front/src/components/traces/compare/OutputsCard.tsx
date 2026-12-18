import { lineDiff } from "@lib/compareRuns";
import { DIFF } from "@lib/interfaces/compareRunsTypes";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

import type { OutputsCardProps } from "@components/traces/compare/interfaces/compareScreenTypes";

const MARK = { [DIFF.same]: " ", [DIFF.onlyA]: "A", [DIFF.onlyB]: "B" };

/**
 * A's and B's outputs diffed line by line, when both runs were traced in full. Metadata-only runs
 * carry no output, and the card says so rather than diffing nothing.
 */
export const OutputsCard = ({ a, b }: OutputsCardProps) => {
  const diff = a.output !== null && b.output !== null ? lineDiff(a.output, b.output) : null;

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="compare-outputs"
    >
      <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.compareOutputs}</h2>
      {diff === null ? (
        <p className="text-xs text-slate-400">{TRACES_TEXT.compareNoOutputs}</p>
      ) : diff.every((line) => line.kind === DIFF.same) ? (
        <p className="text-xs text-slate-400">{TRACES_TEXT.compareSameOutput}</p>
      ) : (
        <pre className="ik-scroll-x max-h-96 overflow-auto rounded-lg border border-ink-800 bg-ink-950 py-2 font-mono text-micro leading-relaxed">
          {diff.map((line, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a diff line's place is its identity; lines repeat.
              key={index}
              className={cn(
                "flex gap-3 px-3",
                line.kind === DIFF.onlyA && "bg-chart-1/10 text-cyan-200",
                line.kind === DIFF.onlyB && "bg-chart-2/10 text-pink-200",
                line.kind === DIFF.same && "text-slate-400",
              )}
            >
              <span className="w-3 flex-none select-none text-slate-600">{MARK[line.kind]}</span>
              <span className="break-all whitespace-pre-wrap">{line.text}</span>
            </div>
          ))}
        </pre>
      )}
    </section>
  );
};
