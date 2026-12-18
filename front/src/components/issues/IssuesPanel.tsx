"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { useOpenIssue } from "@lib/issueState";
import { ROUTES } from "@lib/routes";
import { useIssueCounts } from "@lib/useIssueCounts";
import { RAIL_LIMIT, useIssues } from "@lib/useIssues";
import { ISSUES_TEXT } from "@text/issues";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IssueRowCompact } from "./IssueRowCompact";

/**
 * The issues panel in the work area's right column (IKN-14 §2).
 *
 * **Four rows at most.** The ticket says a rail that scrolls everything is not a rail, and the
 * footer is what makes the ceiling honest: `N more unresolved · open Issues →` is read from the
 * segment counts rather than from the page, so it is the true remainder and not "there might be
 * more". It costs nothing: the count is one app-wide poll shared with the rail's badge and
 * the view's segment labels — see `useIssueCounts.ts`.
 *
 * **Three empty states, never collapsed into one.** `Signals.tsx` names collapsing them as the one
 * thing a monitoring tool must not do, and this is the panel where it would be most tempting: a
 * failed request is not a quiet hour, and neither of them is a collector that has not grouped
 * anything yet. All three are an empty box; only the words tell the reader which one they are
 * looking at.
 */
export const IssuesPanel = ({ service }: { service: string }) => {
  const issues = useIssues(service, "unresolved", { limit: RAIL_LIMIT });
  const { counts } = useIssueCounts();
  const [, openIssue] = useOpenIssue();

  // The scope travels with the link, exactly as the rail's own view links do: arriving at the
  // issues view having lost the service you were looking at is arriving at a different question.
  const search = useSearchParams().toString();
  // `issues.rows`, not the payload's: the claim overlay has already taken out anything just
  // resolved, so a row the reader has acted on leaves the panel at once.
  const rows = issues.rows;
  const remaining = Math.max(0, (counts?.unresolved ?? rows.length) - rows.length);

  /*
   * One instant for the whole panel.
   *
   * Four rows each calling `Date.now()` would each get a different one, and two issues seen in the
   * same minute could land in different recency tiers — which is a dot changing colour between two
   * rows for no reason a reader could ever discover.
   */
  const now = Date.now();

  return (
    <Card
      className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none flex min-h-0 flex-1 flex-col overflow-hidden"
      data-testid="issues-panel"
    >
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{ISSUES_TEXT.panelTitle}</CardTitle>
        <CardAction className="ml-auto self-center">
          <span className="text-micro text-slate-500">{ISSUES_TEXT.panelNote}</span>
        </CardAction>
      </CardHeader>
      <CardContent
        className="px-0 flex min-h-0 flex-1 flex-col overflow-y-auto ik-scroll"
        data-testid="issues-panel-scroll"
      >
        {rows.length > 0 ? (
          <>
            {rows.map((row) => (
              <IssueRowCompact
                key={row.fingerprint}
                row={row}
                now={now}
                /* The payload's axis, not the claim-filtered rows': the window is one fact about the
                 page, and a row hidden by an optimistic claim does not move it. */
                spark={issues.data?.spark ?? null}
                onOpen={() => openIssue(row.fingerprint)}
              />
            ))}
            {remaining > 0 && (
              <Link
                href={search ? `${ROUTES.issues}?${search}` : ROUTES.issues}
                className="bg-ink-950 px-2.75 py-1.75 text-micro transition-colors duration-150 ease-out hover:text-slate-100 text-slate-400"
                data-testid="issues-more-link"
              >
                {ISSUES_TEXT.more(remaining)}
              </Link>
            )}
          </>
        ) : (
          <Empty
            loading={issues.loading}
            error={issues.error}
            nothingAtAll={counts !== null && counts.unresolved + counts.resolved + counts.ignored === 0}
            onRetry={issues.reload}
          />
        )}
      </CardContent>
    </Card>
  );
};

/**
 * Why the panel is empty, in the fewest honest words — and it is three different reasons.
 *
 * The mark is what separates the first from the other two: a question while the answer is in
 * flight, a sentence once it is not, and no answer can produce the mark (IKN-57).
 */
const Empty = ({
  loading,
  error,
  nothingAtAll,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  nothingAtAll: boolean;
  onRetry: () => void;
}) => (
  // One element for three sentences — which is why it has a name and the sentences do not.
  <p
    className="px-2.75 py-3 text-micro leading-relaxed text-slate-400"
    data-testid="issues-panel-empty"
  >
    {loading ? (
      <LoadingNote>{ISSUES_TEXT.loading}</LoadingNote>
    ) : error !== null ? (
      <>
        {error}{" "}
        <button
          type="button"
          onClick={onRetry}
          className="underline underline-offset-2 transition-colors duration-150 ease-out hover:text-slate-100"
          data-testid="issues-panel-retry"
        >
          {ISSUES_TEXT.retry}
        </button>
      </>
    ) : nothingAtAll ? (
      // Not "nothing is broken": nothing has been *grouped*, which on a fresh install is the
      // collector having had nothing to group rather than a fleet in perfect health.
      ISSUES_TEXT.nothingYet
    ) : (
      ISSUES_TEXT.none
    )}
  </p>
);
