import { TREND } from "@lib/interfaces/variationTypes";

import type { Variation } from "@lib/interfaces/variationTypes";

/** Under half a percent either way reads as no change: noise, not a trend. */
const FLAT = 0.005;

/**
 * This period against the one before it (IKN-130's KPIs and site cards). A previous period of zero
 * gives no ratio — "+∞ %" says nothing — but still a direction when something arrived.
 */
export const variation = (now: number, before: number): Variation => {
  if (before === 0) return { ratio: null, trend: now > 0 ? TREND.up : TREND.flat };
  const ratio = (now - before) / before;
  if (Math.abs(ratio) < FLAT) return { ratio: 0, trend: TREND.flat };
  return { ratio, trend: ratio > 0 ? TREND.up : TREND.down };
};

/** "+12 %", "−4 %", "0 %"; a typographic minus, as every other signed figure in the app. */
export const formatVariation = ({ ratio }: Variation): string | null => {
  if (ratio === null) return null;
  const pct = Math.round(ratio * 100);
  if (pct === 0) return "0 %";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)} %`;
};
