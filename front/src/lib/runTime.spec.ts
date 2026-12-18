import { TIME_PART } from "@lib/interfaces/runTimeTypes";
import { CONTENT_STATE, SPAN_STATUS_CODE } from "@lib/interfaces/traceSpanTypes";
import { modelTimeUs, timeSplit } from "@lib/runTime";
import { describe, expect, it } from "vitest";

import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

const span = (over: Partial<SpanRow>): SpanRow => ({
  spanId: "s",
  parentSpanId: "root",
  service: "fathom-front",
  name: "chat",
  kind: 1,
  startUs: 0,
  durationUs: 100,
  statusCode: SPAN_STATUS_CODE.ok,
  statusMessage: null,
  genAiOperation: "chat",
  genAiModel: "qwen",
  inputTokens: null,
  outputTokens: null,
  attrs: null,
  events: [],
  content: null,
  contentState: CONTENT_STATE.none,
  contentDays: null,
  contentUntilUs: null,
  ...over,
});

describe("modelTimeUs", () => {
  it("sums model calls and counts overlapping ones once", () => {
    const spans = [
      span({ spanId: "a", startUs: 0, durationUs: 100 }),
      span({ spanId: "b", startUs: 50, durationUs: 100 }),
      span({ spanId: "c", startUs: 400, durationUs: 10 }),
      span({
        spanId: "root",
        parentSpanId: null,
        genAiOperation: "invoke_workflow",
        genAiModel: null,
        durationUs: 1000,
      }),
    ];
    expect(modelTimeUs(spans)).toBe(160);
  });

  it("is zero for a run with no model call", () => {
    expect(modelTimeUs([])).toBe(0);
  });
});

describe("timeSplit", () => {
  it("splits load, first token and the rest from the span's own attributes", () => {
    const call = span({
      durationUs: 2_000_000,
      attrs: { "officina.first_token_ms": 300, "officina.model.load_ms": 200 },
    });
    expect(timeSplit(call)).toEqual([
      { part: TIME_PART.load, ms: 200 },
      { part: TIME_PART.firstToken, ms: 300 },
      { part: TIME_PART.generation, ms: 1500 },
    ]);
  });

  it("gives no split without a first-token time", () => {
    expect(timeSplit(span({ attrs: { "officina.model.load_ms": 200 } }))).toBeNull();
  });
});
