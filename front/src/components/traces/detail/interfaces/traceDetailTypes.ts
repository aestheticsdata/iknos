import type { SpanRow, WaterfallLine } from "@lib/interfaces/traceSpanTypes";

/** What the ↑ / ↓ keys walk (IKN-132): the waterfall's lines, and which one is picked. */
export type SpanArrows = {
  lines: WaterfallLine[];
  pickedId: string | null;
  onPick: (spanId: string) => void;
};

export type CompareAttemptsLinkProps = {
  span: SpanRow;
  spans: SpanRow[];
  traceId: string;
};
