import { COMPARE_BAR, DELTA, DIFF } from "@lib/interfaces/compareRunsTypes";
import { SPAN_KIND } from "@lib/interfaces/spanKindTypes";
import { contentOf, messagesOf } from "@lib/runInsights";
import { modelTimeUs } from "@lib/runTime";
import { attrOf, CONTENT_KEY, OFFICINA, promptVersionOf, spanKindOf } from "@lib/spanKind";

import type {
  CompareBar,
  CompareRow,
  CompareSide,
  DiffLine,
  RowFormat,
  SideSummary,
} from "@lib/interfaces/compareRunsTypes";
import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

/** A gap before the first model call shorter than this is not "waiting", just bookkeeping. */
const WAIT_FLOOR_US = 50_000;

/** A span and everything under it, the span first. */
export function subtreeOf(spans: SpanRow[], rootId: string): CompareSide | null {
  const root = spans.find((span) => span.spanId === rootId);
  if (root === undefined) return null;
  const children = new Map<string, SpanRow[]>();
  for (const span of spans) {
    if (span.parentSpanId === null) continue;
    children.set(span.parentSpanId, [...(children.get(span.parentSpanId) ?? []), span]);
  }
  const out: SpanRow[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const span = stack.pop() as SpanRow;
    out.push(span);
    stack.push(...(children.get(span.spanId) ?? []));
  }
  return { root, spans: out };
}

/** The attempt spans of a trace, oldest first: the "attempts in this trace" candidates. */
export const attemptsOf = (spans: SpanRow[]): SpanRow[] =>
  spans.filter((span) => spanKindOf(span) === SPAN_KIND.attempt).sort((a, b) => a.startUs - b.startUs);

/** The first two sibling attempts, else the first two attempts at all. */
export function defaultPair(spans: SpanRow[]): [string, string] | null {
  const attempts = attemptsOf(spans);
  for (const first of attempts) {
    const sibling = attempts.find((other) => other !== first && other.parentSpanId === first.parentSpanId);
    if (sibling !== undefined) return [first.spanId, sibling.spanId];
  }
  return attempts.length >= 2 ? [attempts[0].spanId, attempts[1].spanId] : null;
}

const sum = (values: (number | null)[]) =>
  values.some((value) => value !== null) ? values.reduce<number>((total, value) => total + (value ?? 0), 0) : null;

export function summarise(side: CompareSide): SideSummary {
  const models = side.spans
    .filter((span) => spanKindOf(span) === SPAN_KIND.model)
    .sort((a, b) => a.startUs - b.startUs);
  const verdicts = side.spans.filter((span) => spanKindOf(span) === SPAN_KIND.verdict);
  const last = models.at(-1);
  const text = last === undefined ? [] : messagesOf(contentOf(last, CONTENT_KEY.output)).map((m) => m.text);
  const prompt = [side.root, ...side.spans].map(promptVersionOf).find((value) => value !== null) ?? null;

  return {
    name: side.root.name,
    prompt,
    model: models.find((span) => span.genAiModel !== null)?.genAiModel ?? null,
    durationUs: side.root.durationUs,
    modelTimeUs: modelTimeUs(side.spans),
    modelStartUs: models.length === 0 ? null : models[0].startUs - side.root.startUs,
    tokensIn: sum(models.map((span) => span.inputTokens)),
    tokensOut: sum(models.map((span) => span.outputTokens)),
    passed: verdicts.length === 0 ? null : verdicts.every((span) => attrOf(span, OFFICINA.gatePass) === true),
    output: text.length === 0 ? null : text.join("\n"),
  };
}

/** The side's bars from its own start: the step, waiting before the first call, each model call. */
export function timelineBars(side: CompareSide): CompareBar[] {
  const start = side.root.startUs;
  const models = side.spans
    .filter((span) => spanKindOf(span) === SPAN_KIND.model)
    .sort((a, b) => a.startUs - b.startUs);
  const bars: CompareBar[] = [{ kind: COMPARE_BAR.step, fromUs: 0, toUs: side.root.durationUs }];
  if (models.length > 0 && models[0].startUs - start >= WAIT_FLOOR_US) {
    bars.push({ kind: COMPARE_BAR.waiting, fromUs: 0, toUs: models[0].startUs - start });
  }
  for (const span of models) {
    bars.push({ kind: COMPARE_BAR.model, fromUs: span.startUs - start, toUs: span.startUs - start + span.durationUs });
  }
  return bars;
}

/** `+96 %` / `−12 %` / `same`, for numbers where more is just more. */
function numericRow(key: string, values: [number | null, number | null], format: (v: number) => string): CompareRow {
  const [a, b] = values;
  const shown = { a: a === null ? "—" : format(a), b: b === null ? "—" : format(b) };
  if (a === null || b === null) return { key, ...shown, delta: DELTA.none, label: "—" };
  if (a === b) return { key, ...shown, delta: DELTA.same, label: "same" };
  if (a === 0) return { key, ...shown, delta: DELTA.more, label: "new" };
  const pct = Math.round(((b - a) / a) * 100);
  return { key, ...shown, delta: b > a ? DELTA.more : DELTA.less, label: `${pct > 0 ? "+" : "−"}${Math.abs(pct)} %` };
}

function textRow(key: string, a: string | null, b: string | null): CompareRow {
  const shown = { a: a ?? "—", b: b ?? "—" };
  if (a === null && b === null) return { key, ...shown, delta: DELTA.none, label: "—" };
  return a === b
    ? { key, ...shown, delta: DELTA.same, label: "same" }
    : { key, ...shown, delta: DELTA.differs, label: "differs" };
}

const verdictText = (passed: boolean | null) => (passed === null ? null : passed ? "passed" : "failed");

/** The side-by-side table, B against A. */
export function compareRows(a: SideSummary, b: SideSummary, format: RowFormat): CompareRow[] {
  return [
    textRow("prompt", a.prompt === null ? null : `v${a.prompt}`, b.prompt === null ? null : `v${b.prompt}`),
    textRow("model", a.model, b.model),
    numericRow("duration", [a.durationUs, b.durationUs], format.duration),
    numericRow("modelTime", [a.modelTimeUs, b.modelTimeUs], format.duration),
    numericRow("modelStart", [a.modelStartUs, b.modelStartUs], format.duration),
    numericRow("tokensIn", [a.tokensIn, b.tokensIn], format.tokens),
    numericRow("tokensOut", [a.tokensOut, b.tokensOut], format.tokens),
    textRow("verdict", verdictText(a.passed), verdictText(b.passed)),
  ];
}

/** Line diff by longest common subsequence: lines only in A, only in B, and shared, in order. */
export function lineDiff(a: string, b: string): DiffLine[] {
  const left = a.split("\n");
  const right = b.split("\n");
  const table = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      out.push({ kind: DIFF.same, text: left[i] });
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      out.push({ kind: DIFF.onlyA, text: left[i++] });
    } else {
      out.push({ kind: DIFF.onlyB, text: right[j++] });
    }
  }
  while (i < left.length) out.push({ kind: DIFF.onlyA, text: left[i++] });
  while (j < right.length) out.push({ kind: DIFF.onlyB, text: right[j++] });
  return out;
}
