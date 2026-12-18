import type { Side } from "@components/traces/compare/interfaces/compareScreenTypes";

/** A in `chart-1` cyan, B in `chart-2` pink (IKN-139). */
export const SIDE_INK: Record<Side, string> = {
  a: "var(--color-chart-1)",
  b: "var(--color-chart-2)",
};
