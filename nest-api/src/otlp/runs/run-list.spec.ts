import { CHECKS, REVIEW, RUN_STATE, TELEMETRY } from "@contracts/ai-runs";
import { describe, expect, it } from "vitest";
import { RUN_POINTS_CAP, runCharts, runKpis } from "./run-list";

import type { AiRunSummary } from "@contracts/ai-runs";

const DAY_US = 86_400_000_000;
const FROM = new Date("2026-12-01T00:00:00Z");
const TO = new Date("2026-12-04T00:00:00Z");

const run = (overrides: Partial<AiRunSummary>): AiRunSummary => ({
  traceId: "t",
  service: "pfa-nest-api",
  pipeline: "draft",
  pipelineVersion: 1,
  startUs: FROM.getTime() * 1000,
  durationUs: 1_000_000,
  spanCount: 3,
  steps: 2,
  state: RUN_STATE.completed,
  checks: CHECKS.passed,
  failedGates: 0,
  review: REVIEW.none,
  telemetry: TELEMETRY.full,
  contentUntilUs: null,
  inputTokens: 100,
  outputTokens: 20,
  prompts: [],
  model: null,
  ...overrides,
});

const RUNS = [
  run({ traceId: "a", durationUs: 1_000_000 }),
  run({ traceId: "b", durationUs: 3_000_000, checks: CHECKS.failed, startUs: FROM.getTime() * 1000 + DAY_US }),
  run({ traceId: "c", service: "bkmk-nest-api", checks: CHECKS.none, startUs: FROM.getTime() * 1000 + 2 * DAY_US }),
  run({ traceId: "d", state: RUN_STATE.running, durationUs: 9_000_000, checks: CHECKS.pending }),
];

describe("runKpis", () => {
  it("splits tokens and spreads durations over completed runs only", () => {
    const kpis = runKpis(RUNS);
    expect(kpis).toMatchObject({ inputTokens: 400, outputTokens: 80, tokens: 480, durationMaxUs: 3_000_000 });
    expect(kpis.durationP50Us).toBe(1_000_000);
  });
});

describe("runCharts", () => {
  const charts = runCharts(RUNS, { from: FROM, to: TO });

  it("counts runs per UTC day across the window, zeros included", () => {
    expect(charts.runsPerDay).toEqual([2, 1, 1]);
  });

  it("splits each service's runs by check result, pending as no checks", () => {
    expect(charts.byService).toEqual([
      { service: "pfa-nest-api", passed: 1, failed: 1, none: 1 },
      { service: "bkmk-nest-api", passed: 0, failed: 0, none: 1 },
    ]);
  });

  it("plots completed runs only, newest first", () => {
    expect(charts.points.map((point) => point.traceId)).toEqual(["c", "b", "a"]);
    expect(charts.pointsCapped).toBe(false);
  });

  it("caps the scatter and says so", () => {
    const many = Array.from({ length: RUN_POINTS_CAP + 1 }, (_, i) => run({ traceId: `r${i}`, startUs: i }));
    expect(runCharts(many, { from: FROM, to: TO }).pointsCapped).toBe(true);
  });
});
