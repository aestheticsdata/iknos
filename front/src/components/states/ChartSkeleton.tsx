import { Skeleton } from "@components/ui/skeleton";
import { cn } from "@lib/utils";

import type { SkeletonProps } from "@components/states/interfaces/stateTypes";

/** Bar heights of the placeholder, in percent: a plausible day, not a flat line. */
const BARS = [30, 45, 38, 60, 52, 70, 48, 65, 80, 58, 42, 55, 68, 74, 50, 36, 62, 78, 44, 57, 66, 40, 53, 71].map(
  (height, i) => ({ key: `bar-${i}`, height }),
);

/** A KPI row and a chart while they load (IKN-127). */
export const ChartSkeleton = ({ className }: SkeletonProps) => (
  <div
    className={cn("flex flex-col gap-5 p-5", className)}
    aria-busy="true"
  >
    <div className="flex gap-3">
      {["kpi-a", "kpi-b", "kpi-c"].map((key) => (
        <Skeleton
          key={key}
          className="h-8 w-24 bg-ink-850"
        />
      ))}
    </div>
    <div className="flex h-40 items-end gap-0.5 border-b border-slate-800">
      {BARS.map(({ key, height }) => (
        <div
          key={key}
          className="flex-1 rounded-t-xs bg-ink-850"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  </div>
);
