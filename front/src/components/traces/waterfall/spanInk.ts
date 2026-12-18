import { SPAN_KIND } from "@lib/interfaces/spanKindTypes";

import type { SpanKind } from "@lib/interfaces/spanKindTypes";

/**
 * Bar and chip ink per span kind (IKN-132, the legend of `04-trace.png`): steps blue, model calls
 * cyan, checks amber, humans pink, the rest slate. A failed span is red whatever its kind.
 */
export const SPAN_INK: Record<SpanKind, { bar: string; chip: string }> = {
  [SPAN_KIND.run]: { bar: "bg-slate-500", chip: "border-slate-700 text-slate-300" },
  [SPAN_KIND.step]: { bar: "bg-blue-500", chip: "border-blue-500/40 text-blue-300" },
  [SPAN_KIND.gate]: { bar: "bg-amber-500", chip: "border-amber-500/40 text-amber-300" },
  [SPAN_KIND.attempt]: { bar: "bg-slate-600", chip: "border-slate-700 text-slate-400" },
  [SPAN_KIND.model]: { bar: "bg-cyan-500", chip: "border-cyan-500/40 text-cyan-300" },
  [SPAN_KIND.tool]: { bar: "bg-slate-500", chip: "border-slate-700 text-slate-400" },
  [SPAN_KIND.verdict]: { bar: "bg-amber-500", chip: "border-amber-500/40 text-amber-300" },
  [SPAN_KIND.human]: { bar: "bg-pink-500", chip: "border-pink-500/40 text-pink-300" },
  [SPAN_KIND.other]: { bar: "bg-slate-600", chip: "border-slate-700 text-slate-400" },
};

export const FAILED_INK = { bar: "bg-red-500", chip: "border-red-500/40 text-red-300" };
