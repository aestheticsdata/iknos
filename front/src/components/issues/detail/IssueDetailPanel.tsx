"use client";

import { IssueOccurrences } from "@components/issues/detail/IssueOccurrences";
import { IssueTraceLink } from "@components/issues/detail/IssueTraceLink";
import { PanelSkeleton } from "@components/states/PanelSkeleton";
import { Button } from "@components/ui/button";
import { formatCount } from "@lib/format";
import { ISSUE_ACTION, ISSUE_STATUS } from "@lib/interfaces/issueActionTypes";
import { formatAgo, issueTitle } from "@lib/issueFormat";
import { useIssueActions, useIssueDetail, useOccurrences } from "@lib/useIssues";
import { cn } from "@lib/utils";
import { fullInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ISSUES_TEXT } from "@text/issues";
import { X } from "lucide-react";

import type { IssueDetailPanelProps } from "@components/issues/interfaces/issuesScreenTypes";
import type { IssueAction } from "@lib/interfaces/issueActionTypes";

const STATUS_CHIP = {
  [ISSUE_STATUS.unresolved]: "border-red-500/40 bg-red-500/10 text-red-300",
  [ISSUE_STATUS.resolved]: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  [ISSUE_STATUS.ignored]: "border-slate-700 bg-ink-850 text-slate-400",
};

/**
 * One issue in full (IKN-133, `05-issues.png`), replacing the old modal: status, events / last
 * seen / first seen, occurrences over 48 h, the latest stack, the request's logs or "no trace id",
 * and the actions pinned at the bottom — Resolve / Ignore while unresolved, Reopen otherwise.
 */
export const IssueDetailPanel = ({ fingerprint, onClose }: IssueDetailPanelProps) => {
  const detail = useIssueDetail(fingerprint);
  const occurrences = useOccurrences(fingerprint);
  const actions = useIssueActions();
  const { tz } = useZone();
  const issue = detail.data;

  if (issue === null) {
    return (
      <div className="flex flex-col gap-3 p-4">
        {detail.error ? <p className="text-xs text-slate-500">{detail.error}</p> : <PanelSkeleton />}
      </div>
    );
  }

  const status = actions.statusOf(issue);
  const now = Date.now();
  const act = (action: IssueAction) => {
    void actions.run(issue.fingerprint, action);
    // Closed on the way out: the optimistic claim already moved the row, and a failure toasts.
    onClose();
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      data-testid="issue-panel"
    >
      <div className="ik-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <header className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="font-mono text-xs text-slate-400">
              {issue.service} · {issue.fingerprint}
            </span>
            <h2 className="font-display text-lg leading-snug font-semibold break-words text-slate-50">
              {issueTitle(issue)}
            </h2>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-slate-400"
            onClick={onClose}
            aria-label={ISSUES_TEXT.panelClose}
            data-testid="issue-close"
          >
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="flex flex-wrap gap-1.5">
          <span
            className={cn(
              "rounded-md border px-1.5 py-0.5 font-mono text-micro uppercase transition-colors duration-150",
              STATUS_CHIP[status],
            )}
          >
            {status}
          </span>
          {issue.regression && (
            <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-micro text-amber-300 uppercase">
              {ISSUES_TEXT.regression}
            </span>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <Fact
            label={ISSUES_TEXT.eventsLabel}
            value={formatCount(issue.eventCount)}
          />
          <Fact
            label={ISSUES_TEXT.tileLastSeen}
            value={formatAgo(issue.lastSeen, now)}
            hint={fullInstant(issue.lastSeen, tz)}
          />
          <Fact
            label={ISSUES_TEXT.tileFirstSeen}
            value={formatAgo(issue.firstSeen, now)}
            hint={fullInstant(issue.firstSeen, tz)}
          />
        </dl>

        <IssueOccurrences
          series={occurrences.data ?? null}
          error={occurrences.error}
        />

        <section className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs text-slate-400">{ISSUES_TEXT.stack}</span>
          {issue.latest?.stack ? (
            <pre
              className="ik-scroll-x max-h-64 overflow-auto rounded-lg border border-ink-800 bg-ink-950 p-3 font-mono text-micro leading-relaxed text-slate-300"
              data-testid="issue-stack"
            >
              {issue.latest.stack}
            </pre>
          ) : (
            <p className="text-xs text-slate-500">{ISSUES_TEXT.noStack}</p>
          )}
        </section>

        <IssueTraceLink issue={issue} />
      </div>

      <footer className="grid flex-none grid-cols-2 gap-2 border-t border-ink-800 bg-ink-900 p-3">
        {status === ISSUE_STATUS.unresolved ? (
          <>
            <Button
              size="sm"
              onClick={() => act(ISSUE_ACTION.resolve)}
              data-testid="issue-resolve"
            >
              {ISSUES_TEXT.resolve}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-ink-800"
              onClick={() => act(ISSUE_ACTION.ignore)}
              data-testid="issue-ignore"
            >
              {ISSUES_TEXT.ignore}
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="col-span-2 border-ink-800"
            onClick={() => act(ISSUE_ACTION.reopen)}
            data-testid="issue-reopen"
          >
            {ISSUES_TEXT.reopen}
          </Button>
        )}
      </footer>
    </div>
  );
};

const Fact = ({ label, value, hint }: FactProps) => (
  <div
    className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-ink-800 bg-ink-900 p-2.5"
    title={hint}
  >
    <dt className="text-micro text-slate-500">{label}</dt>
    <dd className="truncate font-mono text-sm text-slate-100 tabular-nums">{value}</dd>
  </div>
);

type FactProps = {
  label: string;
  value: string;
  hint?: string;
};
