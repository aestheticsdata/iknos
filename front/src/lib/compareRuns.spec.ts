import { describe, expect, it } from "vitest";
import { compareRows, defaultPair, lineDiff, subtreeOf, summarise, timelineBars } from "./compareRuns";
import { COMPARE_BAR, DELTA, DIFF } from "./interfaces/compareRunsTypes";

import type { SpanRow } from "./interfaces/traceSpanTypes";

const span = (spanId: string, parentSpanId: string | null, over: Partial<SpanRow>): SpanRow =>
  ({
    spanId,
    parentSpanId,
    service: "officina",
    name: spanId,
    kind: 1,
    startUs: 0,
    durationUs: 0,
    statusCode: 0,
    statusMessage: null,
    genAiOperation: null,
    genAiModel: null,
    inputTokens: null,
    outputTokens: null,
    attrs: null,
    content: null,
    ...over,
  }) as SpanRow;

const SPANS = [
  span("run", null, { durationUs: 10_000_000, genAiOperation: "invoke_workflow" }),
  span("step", "run", { attrs: { "officina.node.id": "draft", "officina.node.kind": "llm" } }),
  span("try1", "step", {
    startUs: 0,
    durationUs: 2_000_000,
    attrs: { "officina.attempt": 1, "gen_ai.prompt.version": 3 },
  }),
  span("call1", "try1", {
    startUs: 10_000,
    durationUs: 1_500_000,
    genAiOperation: "chat",
    genAiModel: "qwen",
    inputTokens: 100,
    outputTokens: 50,
    content: { "gen_ai.output.messages": "line one\nline two" },
  }),
  span("try2", "step", {
    startUs: 3_000_000,
    durationUs: 4_000_000,
    attrs: { "officina.attempt": 2, "gen_ai.prompt.version": 3 },
  }),
  span("call2", "try2", {
    startUs: 4_000_000,
    durationUs: 2_000_000,
    genAiOperation: "chat",
    genAiModel: "qwen",
    inputTokens: 100,
    outputTokens: 80,
    content: { "gen_ai.output.messages": "line one\nline 2" },
  }),
];

describe("compare runs", () => {
  it("pairs the first two sibling attempts", () => {
    expect(defaultPair(SPANS)).toEqual(["try1", "try2"]);
  });

  it("summarises a side from its subtree", () => {
    const side = subtreeOf(SPANS, "try2");
    expect(side?.spans.map((s) => s.spanId)).toEqual(["try2", "call2"]);
    const summary = summarise(side ?? { root: SPANS[0], spans: [] });
    expect(summary).toMatchObject({
      prompt: 3,
      model: "qwen",
      durationUs: 4_000_000,
      modelTimeUs: 2_000_000,
      modelStartUs: 1_000_000,
      tokensIn: 100,
      tokensOut: 80,
      passed: null,
      output: "line one\nline 2",
    });
  });

  it("draws waiting before a late first call, and not before a prompt one", () => {
    const late = timelineBars(subtreeOf(SPANS, "try2") ?? { root: SPANS[0], spans: [] });
    expect(late.map((bar) => bar.kind)).toEqual([COMPARE_BAR.step, COMPARE_BAR.waiting, COMPARE_BAR.model]);
    const prompt = timelineBars(subtreeOf(SPANS, "try1") ?? { root: SPANS[0], spans: [] });
    expect(prompt.map((bar) => bar.kind)).toEqual([COMPARE_BAR.step, COMPARE_BAR.model]);
  });

  it("labels the table's deltas", () => {
    const a = summarise(subtreeOf(SPANS, "try1") ?? { root: SPANS[0], spans: [] });
    const b = summarise(subtreeOf(SPANS, "try2") ?? { root: SPANS[0], spans: [] });
    const rows = compareRows(a, b, { duration: String, tokens: String });
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
    expect(byKey.duration).toMatchObject({ delta: DELTA.more, label: "+100 %" });
    expect(byKey.model).toMatchObject({ delta: DELTA.same });
    expect(byKey.tokensIn).toMatchObject({ delta: DELTA.same });
    expect(byKey.verdict).toMatchObject({ delta: DELTA.none });
  });

  it("diffs outputs line by line", () => {
    expect(lineDiff("line one\nline two", "line one\nline 2")).toEqual([
      { kind: DIFF.same, text: "line one" },
      { kind: DIFF.onlyA, text: "line two" },
      { kind: DIFF.onlyB, text: "line 2" },
    ]);
  });
});
