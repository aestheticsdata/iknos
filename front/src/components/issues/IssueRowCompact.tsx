"use client";

import { IssueSpark } from "@components/issues/IssueSpark";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { formatCount } from "@lib/format";
import { formatAgo, isHot, issueLine, issueTitle, recencyTone, shortFingerprint } from "@lib/issueFormat";
import { TONE, TONE_FILL, TONE_TEXT } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { ISSUES_TEXT } from "@text/issues";

import type { IssueRow } from "@lib/issueTypes";

/**
 * One issue as the rail draws it (IKN-14 §2) — the mockup's three lines.
 *
 * Severity dot, fingerprint chip, count and age on the first; the type and a sparkline on the
 * second; the message and where it happened, clamped to two lines, on the third. The order is the
 * mockup's and it is the order the questions come in: *is this happening now*, *what is it*, *where*.
 *
 * A button rather than a link, like every other row in this application: opening an issue sets a
 * query parameter on the view the reader is already on rather than navigating away from it.
 */
export const IssueRowCompact = ({
  row,
  now,
  spark,
  onOpen,
}: {
  row: IssueRow;
  /** Passed in rather than taken here, so a panel of four rows agrees with itself about "now". */
  now: number;
  /** The page's own axis, for the sparkline — see `IssueSpark`, and the table, which shares it. */
  spark: { from: string; bucketMs: number } | null;
  onOpen: () => void;
}) => {
  const tone = recencyTone(row.lastSeen, now);
  const hot = isHot(row, now);

  return (
    // `issue-row-compact`, apart from the table's `issue-row`: the same fingerprint is drawn by
    // both, and a scope should never have to ask which list it is in.
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full flex-col gap-1 border-b px-2.75 py-2 text-left transition-colors duration-150 ease-out last:border-0 border-ink-800 hover:bg-ink-950",
        // The hot ground is the mockup's, and it is the *same* threshold the dot uses — a row
        // painted hot under a warn dot would be saying two things about one issue.
        hot && "bg-red-500/10",
      )}
      data-testid="issue-row-compact"
      data-fingerprint={row.fingerprint}
    >
      <span className="flex items-center gap-1.75">
        <span
          role="img"
          aria-label={ISSUES_TEXT.recency[tone] ?? tone}
          title={ISSUES_TEXT.recency[tone] ?? tone}
          className={cn("inline-block size-1.5 rounded-full", TONE_FILL[tone])}
        />
        {/* Half the hash: enough to recognise across a session, not enough to verify. The full
            value hangs off the chip itself and is in the URL, which is where an exact value
            belongs.

            It hung off the whole row until the bars below took a bubble of their own: two tooltips
            over one button, one of them following the pointer across the very chart the other was
            covering. A hint belongs to the thing it explains, which for a truncated hash is the
            four characters doing the truncating. */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <span className="flex-none rounded-chip border border-ink-700 bg-ink-950 px-1.25 text-row text-slate-400">
                {shortFingerprint(row.fingerprint)}
              </span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{row.fingerprint}</TooltipContent>
        </Tooltip>
        <span className="flex-1" />
        <span className={cn("text-row font-medium tabular-nums", hot ? TONE_TEXT[TONE.error] : "text-slate-100")}>
          {formatCount(row.eventCount)}
        </span>
        <span className="text-micro text-slate-500">{formatAgo(row.lastSeen, now)}</span>
      </span>

      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-row text-slate-100">{issueTitle(row)}</span>
        {/* 52×14, the mockup's own box. */}
        <IssueSpark
          row={row}
          hot={hot}
          window={spark}
        />
      </span>

      <span className="line-clamp-2 text-micro leading-relaxed text-slate-400">{issueLine(row)}</span>
    </button>
  );
};
