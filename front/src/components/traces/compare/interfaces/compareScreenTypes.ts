import type { CompareSide, SideSummary } from "@lib/interfaces/compareRunsTypes";

/** Which side a card or a bar belongs to. */
export const SIDE = { a: "a", b: "b" } as const;

export type Side = (typeof SIDE)[keyof typeof SIDE];

export type ComparePair = { a: CompareSide; b: CompareSide };

export type CompareBodyProps = {
  pair: ComparePair;
};

export type SideCardProps = {
  side: Side;
  summary: SideSummary;
};

export type CompareTimelineProps = {
  pair: ComparePair;
};

export type CompareTableProps = {
  a: SideSummary;
  b: SideSummary;
};

export type OutputsCardProps = {
  a: SideSummary;
  b: SideSummary;
};
