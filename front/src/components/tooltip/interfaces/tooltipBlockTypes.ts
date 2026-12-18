import type { ReactNode } from "react";

/** One labelled reading in a tooltip, with an optional second column. */
export type TooltipRow = {
  label: string;
  value: ReactNode;
  extra?: ReactNode;
};

export type TooltipBlockProps = {
  subject: ReactNode;
  context?: ReactNode;
  rows?: TooltipRow[];
};
