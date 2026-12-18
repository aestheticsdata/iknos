"use client";

import { IssueSpark } from "@components/issues/IssueSpark";
import { DataTable } from "@components/table/DataTable";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { formatCount } from "@lib/format";
import {
  formatAgo,
  formatRelease,
  isHot,
  issueLine,
  issueTitle,
  recencyTone,
  shortFingerprint,
} from "@lib/issueFormat";
import { TONE_FILL } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { fullInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ISSUES_TEXT } from "@text/issues";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { IssueRow } from "@lib/issueTypes";

/**
 * The full issues table (IKN-14 §1) — the mockup's eight columns.
 *
 * **`ERROR` carries two lines and that is the whole column**: the type in evidence, the message and
 * the file under it. It is the pair that lets a reader recognise an error without opening it, and
 * splitting it across two columns would put half of an identity at the other end of the row.
 *
 * **The affordance is a button inside that cell, not a click handler on the row.** A `<tr>` with an
 * `onClick` is a control a keyboard cannot reach and a screen reader does not announce, and giving
 * the row `role="button"` to fix that costs it its row semantics — so the widest cell holds a real
 * button spanning it, which is both the largest target on the row and a thing `Tab` finds.
 *
 * `RELEASE` shows `—` rather than being dropped while no deploy writes a marker the collector can
 * read (§8.7): a column that appears the day it starts working shifts every other column with it.
 */
export const IssuesTable = ({
  rows,
  spark,
  onOpen,
}: {
  rows: IssueRow[];
  /** The axis every row's series is drawn on — served with the page so the rows are comparable. */
  /** The one axis every row's bars are drawn on — `from` as well as the width, so a bar can name
   *  the two hours it counts rather than only how wide they were. */
  spark: { from: string; bucketMs: number } | null;
  onOpen: (fingerprint: string) => void;
}) => {
  const { tz } = useZone();
  // One instant for the whole table, so two rows in the same minute cannot land in different tiers.
  const now = Date.now();

  const columns: Column<IssueRow>[] = [
    {
      key: "fingerprint",
      header: ISSUES_TEXT.colFingerprint,
      render: (row) => (
        <span className="flex items-center gap-1.5">
          <span
            role="img"
            aria-label={ISSUES_TEXT.recency[recencyTone(row.lastSeen, now)] ?? ""}
            title={ISSUES_TEXT.recency[recencyTone(row.lastSeen, now)] ?? ""}
            className={cn("inline-block size-1.5 rounded-full", TONE_FILL[recencyTone(row.lastSeen, now)])}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <span className="rounded border border-ink-800 bg-ink-850 px-1.25 font-mono text-slate-400">
                  {shortFingerprint(row.fingerprint)}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{row.fingerprint}</TooltipContent>
          </Tooltip>
        </span>
      ),
    },
    {
      key: "error",
      header: ISSUES_TEXT.colError,
      render: (row) => (
        <button
          type="button"
          onClick={() => onOpen(row.fingerprint)}
          className="flex w-full min-w-0 flex-col gap-0.5 text-left transition-colors duration-150 ease-out hover:text-cyan-300"
          data-testid="issue-open"
          data-fingerprint={row.fingerprint}
        >
          <span className="flex items-center gap-1.5">
            <span className={cn("truncate font-medium text-slate-100", isHot(row, now) && "text-red-400")}>
              {issueTitle(row)}
            </span>
            {row.regression && (
              <span className="flex-none rounded border border-amber-500/40 px-1 text-kicker tracking-kicker text-amber-300 uppercase">
                {ISSUES_TEXT.regression}
              </span>
            )}
          </span>
          <span className="line-clamp-2 text-micro text-slate-400">{issueLine(row)}</span>
        </button>
      ),
    },
    { key: "service", header: ISSUES_TEXT.colService, render: (row) => row.service },
    {
      key: "spark",
      header: ISSUES_TEXT.colEvents,
      render: (row) =>
        spark === null ? null : (
          <IssueSpark
            row={row}
            hot={isHot(row, now)}
            window={spark}
          />
        ),
    },
    {
      key: "count",
      header: ISSUES_TEXT.colCount,
      numeric: true,
      render: (row) => formatCount(row.eventCount),
    },
    {
      key: "first",
      header: ISSUES_TEXT.colFirstSeen,
      numeric: true,
      render: (row) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{formatAgo(row.firstSeen, now)}</span>
          </TooltipTrigger>
          <TooltipContent>{fullInstant(row.firstSeen, tz)}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      key: "last",
      header: ISSUES_TEXT.colLastSeen,
      numeric: true,
      render: (row) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{formatAgo(row.lastSeen, now)}</span>
          </TooltipTrigger>
          <TooltipContent>{fullInstant(row.lastSeen, tz)}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      key: "release",
      header: ISSUES_TEXT.colRelease,
      render: (row) => formatRelease(row.lastRelease),
    },
  ];

  return (
    /* `issues-scroll` is this box, not the view's section around it: the table is a scroll
       container, so it is the flex child that shrinks and the one that owns the vertical bar —
       see the nesting note on `DataTable`. `rowAttrs` is the only way onto a `<tr>`. */
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(row) => row.fingerprint}
      rowAttrs={(row) => ({ "data-testid": "issue-row", "data-fingerprint": row.fingerprint })}
      empty={ISSUES_TEXT.emptyTable}
      testId="issues-scroll"
    />
  );
};
