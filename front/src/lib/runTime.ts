import { TIME_PART } from "@lib/interfaces/runTimeTypes";
import { SPAN_KIND } from "@lib/interfaces/spanKindTypes";
import { attrNumber, firstTokenMsOf, OFFICINA, spanKindOf } from "@lib/spanKind";

import type { TimeSegment } from "@lib/interfaces/runTimeTypes";
import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

/**
 * Time spent in model calls across a run (IKN-132's "model time"), in µs. Overlapping calls count
 * once: the union of their intervals, so two calls in parallel never add up to more than the run.
 */
export function modelTimeUs(spans: SpanRow[]): number {
  const intervals = spans
    .filter((span) => spanKindOf(span) === SPAN_KIND.model)
    .map((span) => [span.startUs, span.startUs + span.durationUs] as const)
    .sort((a, b) => a[0] - b[0]);

  let total = 0;
  let open: number | null = null;
  let close = 0;
  for (const [start, end] of intervals) {
    if (open === null || start > close) {
      if (open !== null) total += close - open;
      open = start;
      close = end;
    } else close = Math.max(close, end);
  }
  return open === null ? total : total + close - open;
}

/**
 * A model call's time split (IKN-132): model load, time to first token, then the rest of the call.
 * Only from what the span carries — without a first-token time there is no split, and the caller
 * hides the block rather than guess one.
 */
export function timeSplit(span: SpanRow): TimeSegment[] | null {
  const firstToken = firstTokenMsOf(span);
  if (firstToken === null) return null;
  const load = attrNumber(span, OFFICINA.modelLoadMs) ?? 0;
  const totalMs = span.durationUs / 1000;
  const segments: TimeSegment[] = [];
  if (load > 0) segments.push({ part: TIME_PART.load, ms: load });
  segments.push({ part: TIME_PART.firstToken, ms: firstToken });
  const rest = totalMs - load - firstToken;
  if (rest > 0) segments.push({ part: TIME_PART.generation, ms: rest });
  return segments;
}
