import { MOTION } from "@lib/charts/motion";
import { cn } from "@lib/utils";

import type { StateStripProps } from "@components/charts/kit/interfaces/kitTypes";

/**
 * A state over time as one bar of coloured stretches (IKN-127, handoff `ANSWERS.md` §16): health
 * down and other rules with no single value, the service page's restarts. Build the segments with
 * `stateSegments` (`lib/charts/plot.ts`).
 */
export const StateStrip = ({ segments, colors, from, to, className }: StateStripProps) => {
  const span = Math.max(1, to - from);

  return (
    <div className={cn("relative h-2.5 w-full overflow-hidden rounded-sm bg-slate-800", MOTION.drawX, className)}>
      {segments.map((segment) => (
        <div
          key={`${segment.start}-${segment.state}`}
          className="absolute inset-y-0"
          style={{
            left: `${((segment.start - from) / span) * 100}%`,
            width: `${((segment.end - segment.start) / span) * 100}%`,
            backgroundColor: colors[segment.state] ?? "transparent",
          }}
        />
      ))}
    </div>
  );
};
