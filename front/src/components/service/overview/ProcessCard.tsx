import { formatAgo } from "@lib/issueFormat";
import { formatUptime } from "@lib/serviceFormat";
import { cn } from "@lib/utils";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";

import type { ProcessCardProps } from "@components/service/interfaces/serviceViewTypes";

/** pm2's view of the process: restarts, when it last started, its status. */
export const ProcessCard = ({ runtime }: ProcessCardProps) => {
  const proc = runtime?.process ?? null;

  return (
    <section
      className="flex flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="service-process"
    >
      <h2 className="text-sm font-medium text-slate-200">{SERVICE_PAGE_TEXT.processTitle}</h2>
      {proc === null ? (
        <p className="text-xs text-slate-400">{SERVICE_PAGE_TEXT.noProcess}</p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
          <span
            className={cn("font-display text-xl font-semibold", proc.restarts > 0 ? "text-amber-300" : "text-slate-50")}
          >
            {SERVICE_PAGE_TEXT.restarts(proc.restarts)}
          </span>
          {proc.startedAt && (
            <span className="text-slate-400">
              {SERVICE_PAGE_TEXT.lastStart(formatAgo(proc.startedAt))} ·{" "}
              {SERVICE_PAGE_TEXT.up(formatUptime(proc.startedAt))}
            </span>
          )}
          <span className="font-mono text-slate-500">{SERVICE_PAGE_TEXT.status(proc.status)}</span>
        </div>
      )}
    </section>
  );
};
