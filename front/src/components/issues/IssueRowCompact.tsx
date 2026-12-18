"use client";

import { BucketBars } from "@components/charts/BucketBars";
import { sparkTip } from "@components/issues/sparkTip";
import { Dot } from "@components/legacyUi/Dot";
import { SURFACE_TEXT, SURFACE_TEXT_DIM, SURFACE_TEXT_MUTED, TONE_TEXT } from "@components/legacyUi/surface";
import { Tooltip } from "@components/legacyUi/Tooltip";
import { METRIC } from "@lib/charts/metricTokens";
import { formatCount } from "@lib/format";
import { formatAgo, isHot, issueLine, issueTitle, recencyTone, shortFingerprint } from "@lib/issueFormat";
import { cn } from "@lib/utils";
import { useZone } from "@lib/zoneState";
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
  /** The page's own axis, for the bars — see `sparkTip`, and the table, which shares both. */
  spark: { from: string; bucketMs: number } | null;
  onOpen: () => void;
}) => {
  const { tz } = useZone();
  const tone = recencyTone(row.lastSeen, now);
  const hot = isHot(row, now);

  return (
    // `issue-row-compact`, apart from the table's `issue-row`: the same fingerprint is drawn by
    // both, and a scope should never have to ask which list it is in.
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full flex-col gap-1 border-b px-2.75 py-2 text-left transition-colors duration-150 ease-out last:border-0",
        "border-work-border hover:bg-work-inset",
        // The hot ground is the mockup's, and it is the *same* threshold the dot uses — a row
        // painted hot under a warn dot would be saying two things about one issue.
        hot && "bg-work-error-bg",
      )}
      data-testid="issue-row-compact"
      data-fingerprint={row.fingerprint}
    >
      <span className="flex items-center gap-1.75">
        <Dot
          tone={tone}
          label={ISSUES_TEXT.recency[tone] ?? tone}
        />
        {/* Half the hash: enough to recognise across a session, not enough to verify. The full
            value hangs off the chip itself and is in the URL, which is where an exact value
            belongs.

            It hung off the whole row until the bars below took a bubble of their own: two tooltips
            over one button, one of them following the pointer across the very chart the other was
            covering. A hint belongs to the thing it explains, which for a truncated hash is the
            four characters doing the truncating. */}
        <Tooltip
          mode="hover"
          content={row.fingerprint}
        >
          <span className="flex-none rounded-chip border border-work-border-strong bg-work-inset px-1.25 text-row text-work-text-muted">
            {shortFingerprint(row.fingerprint)}
          </span>
        </Tooltip>
        <span className="flex-1" />
        <span className={cn("text-row font-medium tabular-nums", hot ? TONE_TEXT.work.error : SURFACE_TEXT.work)}>
          {formatCount(row.eventCount)}
        </span>
        <span className={cn("text-micro", SURFACE_TEXT_DIM.work)}>{formatAgo(row.lastSeen, now)}</span>
      </span>

      <span className="flex items-center gap-2">
        <span className={cn("min-w-0 flex-1 truncate text-row", SURFACE_TEXT.work)}>{issueTitle(row)}</span>
        {/* 52×14, the mockup's own box. An occurrence count per interval is a count per bucket, so
            bars (IKN-86); the newest interval is still filling, and hatched. */}
        {/* The same `issue-spark` as the table's column — the two lists are never on one screen,
            and the panel's are reached through `issues-panel` regardless. */}
        <span
          className="h-3.5 w-13 flex-none"
          data-testid="issue-spark"
        >
          <BucketBars
            series={{
              values: row.spark,
              metric: hot ? METRIC.errors : METRIC.neutral,
              partialIndex: row.spark.length > 0 ? row.spark.length - 1 : null,
            }}
            height={13}
            label={ISSUES_TEXT.sparkLabel(issueTitle(row))}
            tip={sparkTip(spark, row.spark, tz)}
          />
        </span>
      </span>

      <span className={cn("line-clamp-2 text-micro leading-relaxed", SURFACE_TEXT_MUTED.work)}>{issueLine(row)}</span>
    </button>
  );
};
