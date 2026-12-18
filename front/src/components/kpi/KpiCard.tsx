import { AnimatedFigure } from "@components/kpi/AnimatedFigure";
import { TREND } from "@lib/interfaces/variationTypes";
import { cn } from "@lib/utils";
import { formatVariation } from "@lib/variation";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import type { KpiCardProps } from "@components/kpi/interfaces/kpiTypes";

const TREND_INK = {
  [TREND.up]: { text: "text-emerald-400", Icon: ArrowUpRight },
  [TREND.down]: { text: "text-red-400", Icon: ArrowDownRight },
  [TREND.flat]: { text: "text-slate-500", Icon: Minus },
};

/**
 * One headline figure (IKN-130, reused by the other M6 screens): label, value in Sora, an optional
 * detail line and the change against the previous period.
 */
export const KpiCard = ({ label, value, detail, variation, variationLabel }: KpiCardProps) => {
  const trend = variation ? TREND_INK[variation.trend] : null;
  const change = variation ? formatVariation(variation) : null;

  return (
    <div
      className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="kpi-card"
    >
      <span className="text-xs text-slate-400">{label}</span>
      <div className="flex items-baseline gap-2">
        <span className="font-display text-2xl font-semibold text-slate-50 tabular-nums">
          <AnimatedFigure text={value} />
        </span>
        {trend && change !== null ? (
          <span
            className={cn("flex items-center gap-0.5 font-mono text-xs tabular-nums", trend.text)}
            title={variationLabel}
          >
            <trend.Icon
              className="size-3"
              aria-hidden="true"
            />
            {change}
          </span>
        ) : null}
      </div>
      {detail ? <span className="truncate text-xs text-slate-500">{detail}</span> : null}
    </div>
  );
};
