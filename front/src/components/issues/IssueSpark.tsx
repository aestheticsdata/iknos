"use client";

import { Sparkline } from "@components/charts/kit/Sparkline";
import { TooltipBlock } from "@components/tooltip/TooltipBlock";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { formatCount } from "@lib/format";
import { issueTitle } from "@lib/issueFormat";
import { intervalLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ISSUES_TEXT } from "@text/issues";

import type { IssueSparkProps } from "@components/issues/interfaces/issuesScreenTypes";

/**
 * An issue's occurrences over the window as the chart kit's sparkline — the rail's row and the
 * table's column draw the same one (IKN-14).
 *
 * Under the pointer it says what the line is and what it adds up to. **The window comes from the
 * server, never from the client's clock**: every row has to sit on one axis to be comparable, and
 * "48 hours back from now" inferred here would put each row on a slightly different one.
 */
export const IssueSpark = ({ row, hot, window }: IssueSparkProps) => {
  const { tz } = useZone();
  const label = ISSUES_TEXT.sparkLabel(issueTitle(row));
  const start = window === null ? Number.NaN : Date.parse(window.from);
  const span =
    window !== null && Number.isFinite(start) ? intervalLabel(start, window.bucketMs * row.spark.length, tz) : null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* The same `issue-spark` in the rail and the table — the two lists are never on one screen. */}
        <span
          role="img"
          aria-label={label}
          className="block h-3.5 w-13 flex-none"
          data-testid="issue-spark"
        >
          <Sparkline
            values={row.spark}
            color={hot ? "var(--color-red-500)" : "var(--color-slate-500)"}
            area
            className="h-3.5 w-13"
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <TooltipBlock
          subject={label}
          context={span}
          rows={[{ label: ISSUES_TEXT.sparkRow, value: formatCount(row.spark.reduce((sum, count) => sum + count, 0)) }]}
        />
      </TooltipContent>
    </Tooltip>
  );
};
