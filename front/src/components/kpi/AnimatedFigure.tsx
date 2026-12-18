"use client";

import { formatFigure, splitFigure } from "@lib/figure";
import { useCountUp } from "@src/hooks/useCountUp";

import type { AnimatedFigureProps } from "@components/kpi/interfaces/kpiTypes";

/**
 * A KPI figure that counts up on first load and eases to each new reading (IKN-146), in the
 * figure's own spelling. Text with no single number (`—`, `12:30`) is shown as it is.
 */
export const AnimatedFigure = ({ text }: AnimatedFigureProps) => {
  const figure = splitFigure(text);
  const shown = useCountUp(figure?.value ?? 0);
  return <>{figure === null ? text : formatFigure(figure, shown)}</>;
};
