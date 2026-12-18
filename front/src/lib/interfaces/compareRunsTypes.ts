import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

/** What is compared (IKN-139): two attempts inside one trace, or two whole traces. */
export const COMPARE_MODE = { attempts: "attempts", traces: "traces" } as const;

export type CompareMode = (typeof COMPARE_MODE)[keyof typeof COMPARE_MODE];

/** One side of the comparison: its root span and every span under it. */
export type CompareSide = { root: SpanRow; spans: SpanRow[] };

/** A side read for meaning: what the cards, the table and the outputs show. */
export type SideSummary = {
  name: string;
  prompt: number | null;
  model: string | null;
  durationUs: number;
  modelTimeUs: number;
  /** When the first model call started, from the side's own start; `null` with no model call. */
  modelStartUs: number | null;
  tokensIn: number | null;
  tokensOut: number | null;
  /** The side's verdict: passed, failed, or `null` with no gate under it. */
  passed: boolean | null;
  /** The last model call's output text; `null` when the run was traced without content. */
  output: string | null;
};

/** One bar of the common timeline, in µs from its side's start. */
export const COMPARE_BAR = { step: "step", waiting: "waiting", model: "model" } as const;

export type CompareBarKind = (typeof COMPARE_BAR)[keyof typeof COMPARE_BAR];

export type CompareBar = { kind: CompareBarKind; fromUs: number; toUs: number };

/** How a table row's two values relate. */
export const DELTA = { same: "same", differs: "differs", more: "more", less: "less", none: "none" } as const;

export type DeltaKind = (typeof DELTA)[keyof typeof DELTA];

export type CompareRow = { key: string; a: string; b: string; delta: DeltaKind; label: string };

/** A line of the output diff. */
export const DIFF = { same: "same", onlyA: "onlyA", onlyB: "onlyB" } as const;

export type DiffKind = (typeof DIFF)[keyof typeof DIFF];

export type DiffLine = { kind: DiffKind; text: string };

/** A side's numbers formatted for the table, given by the caller (formatting lives in the UI). */
export type RowFormat = {
  duration: (us: number) => string;
  tokens: (n: number) => string;
};
