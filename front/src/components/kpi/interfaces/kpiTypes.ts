import type { Variation } from "@lib/interfaces/variationTypes";

export type KpiCardProps = {
  label: string;
  value: string;
  /** The small line under the value: "per visitor", "people · bots"… */
  detail?: string;
  variation?: Variation;
  /** What the variation is against, said once in the card's accessible text. */
  variationLabel?: string;
};

export type AnimatedFigureProps = {
  /** The figure as formatted for display. */
  text: string;
};
