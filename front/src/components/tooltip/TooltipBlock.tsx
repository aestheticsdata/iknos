import { cn } from "@lib/utils";
import { Fragment } from "react";

import type { TooltipBlockProps } from "@components/tooltip/interfaces/tooltipBlockTypes";

/**
 * The body of a structured tooltip, inside shadcn's `TooltipContent`: what it is about, a line of
 * context, then label/value rows with the figures right-aligned. A third column appears only when a
 * row carries one.
 */
export const TooltipBlock = ({ subject, context, rows = [] }: TooltipBlockProps) => {
  const wide = rows.some((row) => row.extra !== undefined);

  return (
    <div className="flex flex-col font-mono">
      <div className="font-medium">{subject}</div>
      {context ? <div className="opacity-70">{context}</div> : null}
      {rows.length > 0 ? (
        <div className={cn("mt-1 grid gap-y-0.5", wide ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[auto_1fr]")}>
          {rows.map((row) => (
            <Fragment key={row.label}>
              <div className="pr-4 opacity-70">{row.label}</div>
              <div className="text-right tabular-nums">{row.value}</div>
              {wide ? <div className="pl-3 text-right tabular-nums">{row.extra}</div> : null}
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
};
