import { DISK_FILL } from "@components/hosts/hostInk";
import { formatBytes } from "@lib/format";
import { diskInk, formatHostPct } from "@lib/hostFormat";
import { cn } from "@lib/utils";
import { HOST_TEXT } from "@text/host";

import type { DiskBarProps } from "@components/hosts/interfaces/hostsScreenTypes";

/** The disk as a solid bar against the `disk_space` lines, with used of total. */
export const DiskBar = ({ gauge, thresholds }: DiskBarProps) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-baseline justify-between text-xs">
      <span className="text-slate-400">{HOST_TEXT.cardDisk}</span>
      <span className="font-mono text-slate-100 tabular-nums">{formatHostPct(gauge.pct)} %</span>
    </div>
    <div className="relative h-2.5 overflow-hidden rounded-full bg-ink-950">
      {gauge.pct !== null && (
        <span
          className={cn(
            "absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500 ease-data motion-safe:animate-draw-x",
            DISK_FILL[diskInk(gauge.pct, thresholds)],
          )}
          style={{ width: `${Math.min(100, gauge.pct)}%` }}
        />
      )}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 w-px bg-amber-400/60"
        style={{ left: `${thresholds.warnPct}%` }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 w-px bg-red-400/60"
        style={{ left: `${thresholds.criticalPct}%` }}
      />
    </div>
    {gauge.usedBytes !== null && gauge.totalBytes !== null && (
      <span className="font-mono text-micro text-slate-500">
        {HOST_TEXT.diskUsed(formatBytes(gauge.usedBytes), formatBytes(gauge.totalBytes))}
      </span>
    )}
  </div>
);
