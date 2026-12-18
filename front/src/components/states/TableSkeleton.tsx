import { Skeleton } from "@components/ui/skeleton";
import { cn } from "@lib/utils";

import type { TableSkeletonProps } from "@components/states/interfaces/stateTypes";

/** Columns of a loading table row, as fractions of the row: time, level, message, status. */
const COLUMNS = ["w-1/5", "w-1/12", "w-2/5", "w-1/24"] as const;

/** Stable row keys, sliced to the row count asked for. */
const ROW_KEYS = Array.from({ length: 24 }, (_, i) => `row-${i}`);

/** A table while it loads (IKN-127): grey rows the shape of the real ones, no spinner. */
export const TableSkeleton = ({ rows = 6, className }: TableSkeletonProps) => (
  <div
    className={cn("flex flex-col divide-y divide-ink-800 px-4", className)}
    aria-busy="true"
  >
    {ROW_KEYS.slice(0, rows).map((rowKey) => (
      <div
        key={rowKey}
        className="flex items-center justify-between gap-4 py-3.5"
      >
        {COLUMNS.map((width) => (
          <Skeleton
            key={width}
            className={cn("h-2.5 bg-ink-850", width)}
          />
        ))}
      </div>
    ))}
  </div>
);
