import { Skeleton } from "@components/ui/skeleton";
import { cn } from "@lib/utils";

import type { SkeletonProps } from "@components/states/interfaces/stateTypes";

/** A detail panel while it loads (IKN-127): title, a 2 × 2 meta grid, a block for the chart or JSON. */
export const PanelSkeleton = ({ className }: SkeletonProps) => (
  <div
    className={cn("flex flex-col gap-3 p-5", className)}
    aria-busy="true"
  >
    <Skeleton className="h-3 w-2/5 bg-ink-850" />
    <Skeleton className="h-4 w-4/5 bg-ink-850" />
    <div className="grid grid-cols-2 gap-2">
      {["a", "b", "c", "d"].map((key) => (
        <Skeleton
          key={key}
          className="h-14 bg-ink-850"
        />
      ))}
    </div>
    <Skeleton className="h-32 bg-ink-850" />
  </div>
);
