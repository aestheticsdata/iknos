"use client";

import { Button } from "@components/ui/button";
import { cn } from "@lib/utils";
import { TriangleAlert } from "lucide-react";

import type { ErrorStateProps } from "@components/states/interfaces/stateTypes";

/**
 * A request that failed (IKN-127): what failed, what it means for the rest of the screen, Retry and
 * Copy error. The other cards keep working; only this one says it could not load.
 */
export const ErrorState = ({ title, body, detail, onRetry, retryLabel, copyLabel, className }: ErrorStateProps) => (
  <div className={cn("flex flex-col items-start gap-3 p-6", className)}>
    <span className="grid size-9 place-items-center rounded-lg border border-red-500/25 bg-red-500/15">
      <TriangleAlert
        className="size-4 text-red-400"
        aria-hidden="true"
      />
    </span>
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      {body ? <div className="text-sm text-slate-400">{body}</div> : null}
    </div>
    <div className="flex flex-wrap gap-2">
      {onRetry ? (
        <Button
          size="sm"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      ) : null}
      {detail ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigator.clipboard.writeText(detail)}
        >
          {copyLabel}
        </Button>
      ) : null}
    </div>
  </div>
);
