"use client";

import { shortModel } from "@lib/aiRunFormat";
import { cn } from "@lib/utils";
import { versionChanges } from "@lib/versionHeatmap";
import { fullInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { TRACES_TEXT } from "@text/traces";

import type { VersionHistoryProps } from "@components/traces/versions/interfaces/versionsScreenTypes";

/** Prompt and model changes in the order they first ran (IKN-136), newest at the top. */
export const VersionHistory = ({ columns }: VersionHistoryProps) => {
  const { tz } = useZone();
  const changes = versionChanges(columns).reverse();

  return (
    <ol
      className="flex flex-col"
      data-testid="version-history"
    >
      {changes.map((change) => (
        <li
          key={`${change.version} ${change.model} ${change.atUs}`}
          className="relative flex flex-col gap-0.5 border-l border-ink-800 py-2 pl-4"
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-3 -left-1 size-2 rounded-full",
              change.changed.prompt ? "bg-cyan-400" : "bg-slate-500",
            )}
          />
          <span className="font-mono text-micro text-slate-500">
            {fullInstant(new Date(change.atUs / 1000).toISOString(), tz)}
          </span>
          <span className="flex flex-wrap gap-1.5 text-xs">
            <span className={change.changed.prompt ? "text-cyan-300" : "text-slate-400"}>
              {TRACES_TEXT.historyPrompt(change.version)}
            </span>
            <span className="text-slate-600">·</span>
            <span className={change.changed.model ? "text-cyan-300" : "text-slate-400"}>
              {TRACES_TEXT.historyModel(shortModel(change.model))}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
};
