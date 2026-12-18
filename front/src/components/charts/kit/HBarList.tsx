import { cn } from "@lib/utils";

import type { HBarListProps } from "@components/charts/kit/interfaces/kitTypes";

/**
 * Ranked horizontal bars (IKN-127): top sources, most failed gates, top pages. A label and its
 * value on one line, a solid bar under it scaled to the largest value. Plain markup: there is no
 * axis to draw and a list reads better to a screen reader than an SVG.
 */
export const HBarList = ({ items, formatValue = String, className }: HBarListProps) => {
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {items.map((item) => (
        <li
          key={item.label}
          className="flex flex-col gap-1.5"
        >
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate text-slate-300">{item.label}</span>
            <span className="font-mono text-slate-200 tabular-nums">{formatValue(item.value)}</span>
          </div>
          <div className="h-1 rounded-full bg-ink-850">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: item.color ?? "var(--color-chart-1)" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};
