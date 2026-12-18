import type { RefObject } from "react";

export type DelegatedTooltipProps = {
  /** The subtree whose `data-hint` descendants this one tooltip speaks for. */
  root: RefObject<HTMLElement | null>;
};
