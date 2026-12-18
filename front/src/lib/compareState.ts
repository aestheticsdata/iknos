"use client";

import { COMPARE_MODE } from "@lib/interfaces/compareRunsTypes";
import { ROUTES } from "@lib/routes";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import type { CompareMode } from "@lib/interfaces/compareRunsTypes";

/**
 * The compare screen's URL (IKN-139): the mode, the trace (attempts mode) and A and B — span ids
 * in attempts mode, trace ids in traces mode.
 */
export const useCompareParams = () =>
  useQueryStates(
    {
      mode: parseAsStringLiteral(Object.values(COMPARE_MODE)).withDefault(COMPARE_MODE.attempts),
      trace: parseAsString,
      a: parseAsString,
      b: parseAsString,
    },
    { history: "replace" },
  );

/** The link the entry points build: runs table (two traces) and span panel (two attempts). */
export const compareHref = (mode: CompareMode, ids: { trace?: string; a: string; b: string }): string => {
  const params = new URLSearchParams({ mode, a: ids.a, b: ids.b });
  if (ids.trace) params.set("trace", ids.trace);
  return `${ROUTES.tracesCompare}?${params.toString()}`;
};
