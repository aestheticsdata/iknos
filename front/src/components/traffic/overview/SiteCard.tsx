"use client";

import { Sparkline } from "@components/charts/kit/Sparkline";
import { AnimatedFigure } from "@components/kpi/AnimatedFigure";
import { useSelectedService } from "@lib/chassisState";
import { formatCount } from "@lib/format";
import { TREND } from "@lib/interfaces/variationTypes";
import { formatShare } from "@lib/trafficFormat";
import { cn } from "@lib/utils";
import { formatVariation, variation } from "@lib/variation";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { SiteCardProps } from "@components/traffic/interfaces/trafficViewTypes";

const TREND_TEXT = {
  [TREND.up]: "text-emerald-400",
  [TREND.down]: "text-red-400",
  [TREND.flat]: "text-slate-500",
};

/**
 * One site at a glance (IKN-130): visitors and their change, an area sparkline over the period,
 * the humans / bots split as one bar, and the top source. The card selects its site.
 */
export const SiteCard = ({ site }: SiteCardProps) => {
  const [, select] = useSelectedService();
  const change = variation(site.visitorDays, site.previousVisitorDays);
  const changeText = formatVariation(change);
  const humans = site.humanShare ?? 0;

  return (
    <button
      type="button"
      onClick={() => select(site.service)}
      aria-label={TRAFFIC_TEXT.openSite(site.service)}
      className="flex h-full w-full flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4 text-left transition-colors duration-150 ease-out hover:border-slate-600"
      data-testid="traffic-site-card"
      data-site={site.service}
    >
      <span className="truncate font-mono text-xs text-slate-300">{site.service}</span>
      {site.requests === 0 ? (
        <span className="text-xs text-slate-500">{TRAFFIC_TEXT.noRequests}</span>
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-xl font-semibold text-slate-50 tabular-nums">
              <AnimatedFigure text={formatCount(site.visitorDays)} />
            </span>
            <span className="text-xs text-slate-500">{TRAFFIC_TEXT.visitors}</span>
            {changeText !== null ? (
              <span
                className={cn("ml-auto font-mono text-xs tabular-nums", TREND_TEXT[change.trend])}
                title={TRAFFIC_TEXT.vsPrevious}
              >
                {changeText}
              </span>
            ) : null}
          </div>
          <Sparkline
            values={site.series}
            area
            className="h-10"
          />
          <div className="flex flex-col gap-1">
            <div
              className="flex h-1.5 overflow-hidden rounded-full bg-amber-500/60"
              aria-hidden="true"
            >
              <span
                className="h-full bg-cyan-500 transition-[width] duration-500 ease-data motion-safe:animate-draw-x"
                style={{ width: `${humans * 100}%` }}
              />
            </div>
            <span className="text-xs text-slate-500">{TRAFFIC_TEXT.humansBar(formatShare(site.humanShare))}</span>
          </div>
          {site.topSource !== null && (
            <span className="truncate text-xs text-slate-500">
              {TRAFFIC_TEXT.topSource} · <span className="text-slate-300">{site.topSource}</span>
            </span>
          )}
        </>
      )}
    </button>
  );
};
