import { attemptsOf } from "@lib/compareRuns";
import { compareHref } from "@lib/compareState";
import { COMPARE_MODE } from "@lib/interfaces/compareRunsTypes";
import { SPAN_KIND } from "@lib/interfaces/spanKindTypes";
import { spanKindOf } from "@lib/spanKind";
import { TRACES_TEXT } from "@text/traces";
import Link from "next/link";

import type { CompareAttemptsLinkProps } from "@components/traces/detail/interfaces/traceDetailTypes";

/**
 * On an attempt that has a sibling attempt: compare this one (A) with the next one, else the one
 * before (B), in "attempts in this trace" mode (IKN-139).
 */
export const CompareAttemptsLink = ({ span, spans, traceId }: CompareAttemptsLinkProps) => {
  if (spanKindOf(span) !== SPAN_KIND.attempt) return null;
  const siblings = attemptsOf(spans).filter((other) => other.parentSpanId === span.parentSpanId);
  const at = siblings.findIndex((other) => other.spanId === span.spanId);
  const other = siblings[at + 1] ?? siblings[at - 1];
  if (other === undefined) return null;

  return (
    <Link
      href={compareHref(COMPARE_MODE.attempts, { trace: traceId, a: span.spanId, b: other.spanId })}
      className="self-start pb-1 text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
      data-testid="compare-attempts"
    >
      {TRACES_TEXT.compareWith} →
    </Link>
  );
};
