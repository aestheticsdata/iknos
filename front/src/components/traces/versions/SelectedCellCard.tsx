"use client";

import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { ROUTES } from "@lib/routes";
import { formatMicros } from "@lib/spanTimeline";
import { TRACES_TEXT } from "@text/traces";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import type { SelectedCellCardProps } from "@components/traces/versions/interfaces/versionsScreenTypes";

/**
 * The selected prompt × model pair (IKN-136): runs · passed · failed · p95, and its runs in the AI
 * runs list, filtered by that prompt and model — the chassis parameters carried along.
 */
export const SelectedCellCard = ({ column }: SelectedCellCardProps) => {
  const search = useSearchParams();

  if (column === null) return <p className="text-xs text-slate-500">{TRACES_TEXT.cellPick}</p>;

  const params = new URLSearchParams(search.toString());
  for (const key of ["step", "ref", "metric", "cell"]) params.delete(key);
  params.set("prompt", column.version);
  params.set("model", column.model);
  const failed = column.checksPassed.total - column.checksPassed.hits;

  return (
    <div
      className="flex flex-col gap-3"
      data-testid="version-cell-card"
    >
      <h3 className="font-mono text-sm text-slate-50">{TRACES_TEXT.cellTitle(column.version, column.model)}</h3>
      <dl className="grid grid-cols-4 gap-2 text-xs">
        {[
          [TRACES_TEXT.cellRuns, formatCount(column.runs)],
          [TRACES_TEXT.cellPassed, formatCount(column.checksPassed.hits)],
          [TRACES_TEXT.cellFailed, formatCount(failed)],
          [TRACES_TEXT.cellP95, column.latencyP95Us.value === null ? MISSING : formatMicros(column.latencyP95Us.value)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-0.5 rounded-lg border border-ink-800 bg-ink-950 p-2"
          >
            <dt className="text-micro text-slate-500">{label}</dt>
            <dd className="font-mono text-slate-100 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href={`${ROUTES.traces}?${params.toString()}`}
        className="self-start text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
        data-testid="version-open-runs"
      >
        {TRACES_TEXT.cellOpenRuns}
      </Link>
    </div>
  );
};
