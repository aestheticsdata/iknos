import { areaPath, curvePath } from "@lib/charts/curvePath";
import { MOTION } from "@lib/charts/motion";
import { PLOT } from "@lib/charts/plot";
import { cn } from "@lib/utils";
import { useId } from "react";

import type { SparklineProps } from "@components/charts/kit/interfaces/kitTypes";

const WIDTH = 100;
const HEIGHT = 24;

/**
 * A sparkline (IKN-127): sidebar services, table trend columns, site cards. Hand-drawn SVG rather
 * than Recharts — a 40 px line in every row of a table does not need an axis engine. A `null` is a
 * hole in the line, not a zero. The stroke does not scale with the box (`non-scaling-stroke`), so
 * it stays 1.25 px whatever width the cell gives it.
 */
export const Sparkline = ({ values, color = "var(--color-chart-1)", area = false, className }: SparklineProps) => {
  const gradientId = useId().replace(/:/g, "");
  const present = values.filter((v): v is number => v !== null);
  const max = Math.max(1, ...present);
  const step = values.length > 1 ? WIDTH / (values.length - 1) : 0;
  const runs: { x: number; y: number }[][] = [[]];
  values.forEach((value, i) => {
    if (value === null) runs.push([]);
    else runs[runs.length - 1].push({ x: i * step, y: HEIGHT - 1 - (value / max) * (HEIGHT - 2) });
  });
  const drawn = runs.filter((run) => run.length > 0);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn("h-4 w-10", MOTION.drawX, className)}
      aria-hidden="true"
    >
      {area ? (
        <defs>
          <linearGradient
            id={gradientId}
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor={color}
              stopOpacity={PLOT.areaTopOpacity}
            />
            <stop
              offset={PLOT.areaMidOffset}
              stopColor={color}
              stopOpacity={PLOT.areaMidOpacity}
            />
            <stop
              offset="100%"
              stopColor={color}
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
      ) : null}
      {drawn.map((run) => (
        <g key={`${run[0].x}`}>
          {area ? (
            <path
              d={areaPath(run, HEIGHT)}
              fill={`url(#${gradientId})`}
            />
          ) : null}
          <path
            d={curvePath(run)}
            fill="none"
            stroke={color}
            strokeWidth={PLOT.strokeWidth}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      ))}
    </svg>
  );
};
