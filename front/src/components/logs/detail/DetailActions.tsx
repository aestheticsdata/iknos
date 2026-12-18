"use client";

import { Button } from "@components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@components/ui/dropdown-menu";
import { useSurroundingLogs } from "@lib/useSurroundingLogs";
import { LOGS_TEXT } from "@text/logs";
import { ChevronDown } from "lucide-react";

import type { DetailActionsProps } from "@components/logs/detail/interfaces/detailTypes";

/**
 * The panel's two actions (IKN-129): Surrounding logs (every service ±30 s, or the line's service
 * ±50 lines from the menu beside it) and Open issue.
 */
export const DetailActions = ({ row, onOpenIssue }: DetailActionsProps) => {
  const surrounding = useSurroundingLogs();

  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="flex">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 rounded-r-none border-ink-800"
          onClick={() => surrounding.allServices(row)}
          data-testid="detail-surrounding"
        >
          {LOGS_TEXT.surrounding}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="rounded-l-none border-l-0 border-ink-800 px-2"
              aria-label={LOGS_TEXT.surroundingSameService}
            >
              <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="border-ink-800"
          >
            <DropdownMenuItem onSelect={() => surrounding.allServices(row)}>
              {LOGS_TEXT.surroundingAll}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => surrounding.sameService(row)}>
              {LOGS_TEXT.surroundingSameService}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="border-ink-800"
        onClick={() => onOpenIssue(row)}
        data-testid="row-detail-issue"
      >
        {LOGS_TEXT.openIssueAction}
      </Button>
    </div>
  );
};
