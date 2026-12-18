"use client";

import { IssueDetailPanel } from "@components/issues/detail/IssueDetailPanel";
import { ISSUE_PANEL_INLINE_PX } from "@components/issues/IssueOverlay";
import { IssueStatsRow } from "@components/issues/IssueStatsRow";
import { ErrorState } from "@components/states/ErrorState";
import { TableSkeleton } from "@components/states/TableSkeleton";
import { Button } from "@components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@components/ui/dropdown-menu";
import { useSelectedService } from "@lib/chassisState";
import { SEGMENTS, useIssueSegment, useIssueSort, useOpenIssue } from "@lib/issueState";
import { ISSUE_SORTS } from "@lib/issueTypes";
import { useIssueCounts } from "@lib/useIssueCounts";
import { useIssues } from "@lib/useIssues";
import { cn } from "@lib/utils";
import { useMinWidth } from "@src/hooks/useMinWidth";
import { ISSUES_TEXT } from "@text/issues";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { IssuesTable } from "./IssuesTable";

/**
 * The issues view (IKN-14 §1) — the full table, its three segments and its three sorts.
 *
 * The detail modal is **not** mounted here: it hangs off the chassis so that `?issue=` opens it
 * from any view — see `IssueModal`'s own note. This page only writes the parameter.
 *
 * **Scoped by the rail, like every other view.** The rail's selection re-scopes the whole
 * application, and a table of the fleet's issues sitting under a rail that says `pfa-api` would be
 * the one thing on screen answering a different question.
 *
 * Segment and sort live in the URL (`issueState.ts`), so a triage view is a link. The open issue
 * does too, which is what lets `⌘I` on a log row and a click in the rail panel arrive at the same
 * modal without either of them knowing the other exists.
 */

/** One page, and how much more a click asks for. The API's own ceiling is `MAX_LIMIT`, 200. */
const PAGE = 50;
const CEILING = 200;

export const IssuesView = () => {
  const [service] = useSelectedService();
  const [segment, setSegment] = useIssueSegment();
  const [sort, setSort] = useIssueSort();
  const [open, setOpen] = useOpenIssue();
  const wide = useMinWidth(ISSUE_PANEL_INLINE_PX);
  const [limit, setLimit] = useState(PAGE);

  const issues = useIssues(service, segment, { sort, limit });
  const { counts } = useIssueCounts();

  const page = issues.data;
  // `issues.rows` rather than `page.rows`: the claim overlay has already taken out anything the
  // reader has just resolved or ignored, which is what makes the action feel like it landed.
  const rows = issues.rows;
  const hasMore = page !== null && page.nextCursor !== null;
  // The server said there is more and the limit is already at its ceiling — the one case the
  // button cannot answer, and the footer says so rather than disappearing.
  const capped = hasMore && limit >= CEILING;

  return (
    <div
      className="flex h-full min-h-0 bg-ink-950"
      data-testid="issues-view"
    >
      <div className="ik-scroll flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <header className="flex flex-none flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-semibold text-slate-50">{ISSUES_TEXT.title}</h1>
          {/* The counts come from the counts route, never the page. `data-segment`, not the label:
              the label carries a live count. */}
          <fieldset
            aria-label={ISSUES_TEXT.segmentLabel}
            className="flex items-center gap-1 rounded-lg border border-ink-800 bg-ink-900 p-0.5"
          >
            {SEGMENTS.map((one) => (
              <Segment
                key={one}
                active={segment === one}
                onPick={() => {
                  setSegment(one);
                  // A new segment is a new list, from its own top.
                  setLimit(PAGE);
                }}
                data-testid="issues-segment"
                data-segment={one}
              >
                {ISSUES_TEXT.segments[one]}
                {counts !== null && <span className="ml-1.5 font-mono text-slate-500 tabular-nums">{counts[one]}</span>}
              </Segment>
            ))}
          </fieldset>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto border-ink-800 text-xs text-slate-300"
                data-testid="issues-sort-menu"
              >
                {ISSUES_TEXT.sortMenu(ISSUES_TEXT.sorts[sort])}
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="border-ink-800"
            >
              {ISSUE_SORTS.map((one) => (
                <DropdownMenuItem
                  key={one}
                  onSelect={() => setSort(one)}
                  data-testid="issues-sort"
                  data-sort={one}
                >
                  {ISSUES_TEXT.sorts[one]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <IssueStatsRow />

        <section className="flex min-h-0 flex-none flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900">
          {issues.error !== null && rows.length === 0 ? (
            <ErrorState
              title={issues.error}
              onRetry={issues.reload}
              retryLabel={ISSUES_TEXT.retry}
              copyLabel={ISSUES_TEXT.retry}
              className="p-6"
            />
          ) : issues.loading ? (
            <TableSkeleton />
          ) : (
            <>
              <IssuesTable
                rows={rows}
                spark={page?.spark ?? null}
                onOpen={setOpen}
              />
              {capped ? (
                <p className="px-4 py-2 text-xs text-slate-500">{ISSUES_TEXT.capped(rows.length)}</p>
              ) : (
                hasMore && (
                  <button
                    type="button"
                    onClick={() => setLimit((current) => Math.min(current + PAGE, CEILING))}
                    className="border-t border-ink-800 px-4 py-2.5 text-left text-xs text-slate-400 transition-colors duration-150 ease-out hover:text-slate-100"
                    data-testid="issues-load-more"
                  >
                    {ISSUES_TEXT.loadMore}
                  </button>
                )
              )}
            </>
          )}
        </section>
      </div>

      {/* Beside the table from 1024 px; under it the chassis sheet takes over (IssueOverlay). */}
      {open !== null && wide && (
        <aside className="hidden w-panel-wide flex-none border-l border-ink-800 bg-ink-900 lg:block">
          <IssueDetailPanel
            key={open}
            fingerprint={open}
            onClose={() => setOpen(null)}
          />
        </aside>
      )}
    </div>
  );
};

/**
 * A segmented control's cell — the shape the range buttons already use in the top bar.
 *
 * The `...rest` onto the button is what lets a call site name it: a `data-testid` handed to a
 * closed props object compiles and never reaches the DOM (hyphenated JSX attributes escape
 * TypeScript's excess-property check).
 */
const Segment = ({
  active,
  onPick,
  children,
  ...rest
}: { active: boolean; onPick: () => void; children: React.ReactNode } & React.ComponentPropsWithoutRef<"button">) => (
  <button
    type="button"
    onClick={onPick}
    aria-pressed={active}
    className={cn(
      "rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-out",
      active ? "bg-ink-800 text-slate-50" : "text-slate-400 hover:text-slate-100",
    )}
    {...rest}
  >
    {children}
  </button>
);
