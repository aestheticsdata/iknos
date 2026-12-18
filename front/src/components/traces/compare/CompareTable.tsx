import { compareRows } from "@lib/compareRuns";
import { formatCount } from "@lib/format";
import { DELTA } from "@lib/interfaces/compareRunsTypes";
import { formatMicros } from "@lib/spanTimeline";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

import type { CompareTableProps } from "@components/traces/compare/interfaces/compareScreenTypes";

const FORMAT = { duration: formatMicros, tokens: formatCount };

/** Prompt, model, duration, model-call start, tokens, verdict — with Δ, the differing cells lit. */
export const CompareTable = ({ a, b }: CompareTableProps) => (
  <section
    className="flex flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900"
    data-testid="compare-table"
  >
    <h2 className="px-4 pt-4 pb-2 text-sm font-medium text-slate-200">{TRACES_TEXT.compareTable}</h2>
    <div className="ik-scroll-x overflow-x-auto">
      <table className="w-full min-w-lg text-left text-xs">
        <thead className="border-y border-ink-800 text-slate-500">
          <tr>
            <th className="px-4 py-2 font-normal" />
            <th className="px-4 py-2 font-normal text-chart-1">{TRACES_TEXT.compareSide.a}</th>
            <th className="px-4 py-2 font-normal text-chart-2">{TRACES_TEXT.compareSide.b}</th>
            <th className="px-4 py-2 text-right font-normal">{TRACES_TEXT.compareDelta}</th>
          </tr>
        </thead>
        <tbody>
          {compareRows(a, b, FORMAT).map((row) => {
            const lit = row.delta !== DELTA.same && row.delta !== DELTA.none;
            return (
              <tr
                key={row.key}
                className="border-b border-ink-800 last:border-b-0"
              >
                <th
                  scope="row"
                  className="px-4 py-2 font-normal text-slate-400"
                >
                  {TRACES_TEXT.compareRows[row.key]}
                </th>
                <td className="px-4 py-2 font-mono text-slate-200 tabular-nums">{row.a}</td>
                <td
                  className={cn(
                    "px-4 py-2 font-mono tabular-nums",
                    lit ? "bg-chart-2/10 text-slate-50" : "text-slate-200",
                  )}
                >
                  {row.b}
                </td>
                <td
                  className={cn(
                    "px-4 py-2 text-right font-mono tabular-nums",
                    row.delta === DELTA.more && "text-amber-300",
                    row.delta === DELTA.less && "text-emerald-300",
                    row.delta === DELTA.differs && "text-chart-2",
                    !lit && "text-slate-500",
                  )}
                >
                  {row.label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </section>
);
