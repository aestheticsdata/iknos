"use client";

import { plotGrid } from "@components/charts/kit/plotChrome";
import { ChartContainer, ChartTooltip } from "@components/ui/chart";
import { MOTION } from "@lib/charts/motion";
import { logTicks, PLOT } from "@lib/charts/plot";
import { cn } from "@lib/utils";
import { Cell, Scatter, ScatterChart, XAxis, YAxis } from "recharts";

import type { ScatterPlotProps } from "@components/charts/kit/interfaces/kitTypes";

const TICK = { fill: "var(--color-plot-tick)", fontSize: PLOT.tickSize, fontFamily: "var(--font-mono)" };

/**
 * One dot per item (IKN-127) — durations per run in the AI runs screen. Dots are 10 px, ringed in
 * ink-900 so overlapping ones stay countable; the colour is the item's category, given by the
 * caller. `logY` puts the Y axis on powers of ten (100 ms → 1 h spans five decades).
 */
export const ScatterPlot = ({ points, logY = false, formatX, formatY, className }: ScatterPlotProps) => {
  const ys = points.map((p) => p.y).filter((y) => y > 0);
  const ticks = logY && ys.length > 0 ? logTicks(Math.min(...ys), Math.max(...ys)) : undefined;

  return (
    <ChartContainer
      config={{}}
      className={cn("aspect-auto h-56 w-full", className)}
    >
      <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {plotGrid()}
        <XAxis
          dataKey="x"
          type="number"
          domain={["dataMin", "dataMax"]}
          tick={TICK}
          tickLine={false}
          axisLine={{ stroke: "var(--color-plot-baseline)" }}
          tickFormatter={formatX}
        />
        <YAxis
          dataKey="y"
          type="number"
          scale={logY ? "log" : "auto"}
          domain={logY && ticks ? [ticks[0], ticks.at(-1) ?? "auto"] : ["auto", "auto"]}
          ticks={ticks}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          width={48}
          tickFormatter={formatY}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--color-plot-crosshair)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            const point = active ? payload?.[0]?.payload : null;
            return point ? (
              <div className="rounded-lg border border-slate-800 bg-popover px-2.5 py-1.5 font-mono text-xs text-slate-200">
                {point.label}
              </div>
            ) : null;
          }}
        />
        <Scatter
          data={points}
          isAnimationActive={false}
          className={MOTION.dots}
        >
          {points.map((p) => (
            <Cell
              key={`${p.x}-${p.y}-${p.label}`}
              fill={p.color}
              fillOpacity={0.9}
              stroke="var(--color-plot-ring)"
              strokeWidth={PLOT.dotRing}
              r={PLOT.dotRadius}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ChartContainer>
  );
};
