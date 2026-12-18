"use client";

import { ErrorState } from "@components/states/ErrorState";
import { Skeleton } from "@components/ui/skeleton";
import { formatCount } from "@lib/format";
import { severityOf } from "@lib/logTypes";
import { useLogSimilar } from "@lib/useLogSimilar";
import { cn } from "@lib/utils";
import { LOGS_TEXT } from "@text/logs";

import type { SimilarSectionProps } from "@components/logs/detail/interfaces/detailTypes";

/**
 * Same message · 24 h (IKN-129): how often this service logged the same normalised message per hour
 * over the last day, as the issue grouping would count it. On an error line, a link to its issue.
 */
export const SimilarSection = ({ row, onOpenIssue }: SimilarSectionProps) => {
  const { data, error, reload } = useLogSimilar(row);
  const peak = Math.max(1, ...(data?.buckets.map((b) => b.count) ?? []));
  const isError = severityOf(row.level) === "error";

  return (
    <section
      className="flex flex-col gap-2 rounded-lg border border-ink-800 bg-ink-900 p-3"
      data-testid="detail-similar"
    >
      <header className="flex items-baseline justify-between text-xs">
        <span className="text-slate-300">{LOGS_TEXT.similarSection}</span>
        {data ? (
          <span className="font-mono text-slate-200 tabular-nums">
            {LOGS_TEXT.similarTotal(formatCount(data.total))}
          </span>
        ) : null}
      </header>
      {error ? (
        <ErrorState
          title={LOGS_TEXT.similarFailed}
          onRetry={reload}
          retryLabel={LOGS_TEXT.retry}
          copyLabel={LOGS_TEXT.copyError}
          className="p-0"
        />
      ) : data === null ? (
        <Skeleton className="h-10 bg-ink-850" />
      ) : (
        <div
          className="flex h-10 items-end gap-0.5 border-b border-slate-800"
          aria-hidden="true"
        >
          {data.buckets.map((bucket) => (
            <span
              key={bucket.t}
              title={`${bucket.t.slice(11, 16)} · ${bucket.count}`}
              className={cn(
                "flex-1 rounded-t-xs transition-[height] duration-300",
                isError ? "bg-red-500" : "bg-cyan-600",
                bucket.count === 0 && "opacity-0",
              )}
              style={{ height: `${(bucket.count / peak) * 100}%` }}
            />
          ))}
        </div>
      )}
      {isError ? (
        <button
          type="button"
          onClick={() => onOpenIssue(row)}
          className="self-start text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
        >
          {LOGS_TEXT.similarIssue}
        </button>
      ) : null}
    </section>
  );
};
