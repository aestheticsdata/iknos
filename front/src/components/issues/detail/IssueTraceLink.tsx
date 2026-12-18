import { useTimeRange } from "@lib/chassisState";
import { logsHref } from "@lib/logsHref";
import { ISSUES_TEXT } from "@text/issues";
import Link from "next/link";

import type { IssueTraceLinkProps } from "@components/issues/interfaces/issuesScreenTypes";

/**
 * How wide a window the correlated-logs link carries around the occurrence: wider than a request,
 * narrow enough that the destination prunes to one or two day partitions (IKN-19).
 */
const TRACE_WINDOW_MS = 5 * 60_000;

/**
 * The round trip from an error to the request that produced it — the point of the panel. Bounded
 * around the occurrence, not the reader's range: the request happened when it happened.
 */
export const IssueTraceLink = ({ issue }: IssueTraceLinkProps) => {
  const [range] = useTimeRange();
  const at = issue.latest === null ? null : Date.parse(issue.latest.ts);

  if (!issue.latest?.traceId || at === null || Number.isNaN(at)) {
    return <p className="text-xs text-slate-500">{ISSUES_TEXT.noTrace}</p>;
  }

  return (
    <Link
      href={logsHref({
        range,
        values: { service: issue.service },
        trace: issue.latest.traceId,
        bounds: {
          from: new Date(at - TRACE_WINDOW_MS).toISOString(),
          to: new Date(at + TRACE_WINDOW_MS).toISOString(),
        },
      })}
      className="self-start text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
      data-testid="issue-open-logs"
    >
      {ISSUES_TEXT.openLogs}
    </Link>
  );
};
