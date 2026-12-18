"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { useDelegatedHint } from "@src/hooks/useDelegatedHint";

import type { DelegatedTooltipProps } from "@components/tooltip/interfaces/delegatedTooltipTypes";

/**
 * One shadcn tooltip for a whole table: every descendant of `root` carrying `data-hint` is hinted.
 *
 * The trigger is an invisible box laid over the hinted element, so the bubble anchors to that cell
 * exactly as a per-cell tooltip would — without ten thousand tooltip roots in a log stream.
 */
export const DelegatedTooltip = ({ root }: DelegatedTooltipProps) => {
  const hint = useDelegatedHint(root);

  return (
    <Tooltip open={hint !== null}>
      <TooltipTrigger asChild>
        <span
          aria-hidden="true"
          className="pointer-events-none fixed"
          style={
            hint
              ? { left: hint.rect.left, top: hint.rect.top, width: hint.rect.width, height: hint.rect.height }
              : { left: 0, top: 0, width: 0, height: 0 }
          }
        />
      </TooltipTrigger>
      <TooltipContent className="max-w-120 font-mono break-words whitespace-pre-line">{hint?.text}</TooltipContent>
    </Tooltip>
  );
};
