import { MOTION } from "@lib/charts/motion";
import { heatOpacity } from "@lib/charts/plot";
import { cn } from "@lib/utils";

import type { HeatCellProps } from "@components/charts/kit/interfaces/kitTypes";

/**
 * A heatmap cell (IKN-127, AI versions): a single cyan hue whose opacity follows the value. A cell
 * with no value is "not run" — a dashed outline and nothing filled, so it is never read as 0 %.
 */
export const HeatCell = ({ value, min, max, children, className }: HeatCellProps) =>
  value === null ? (
    <div className={cn("rounded-lg border border-dashed border-ink-800 p-3 text-slate-500", className)}>{children}</div>
  ) : (
    <div className={cn("relative overflow-hidden rounded-lg border border-cyan-900/40 p-3", className)}>
      <div
        className={cn("absolute inset-0 bg-cyan-600 motion-safe:animate-fade", MOTION.opacity)}
        style={{ opacity: heatOpacity(value, { min, max }) }}
      />
      <div className="relative text-slate-50">{children}</div>
    </div>
  );
