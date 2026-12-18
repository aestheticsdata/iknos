import { CHECKS, REVIEW, RUN_STATE } from "@contracts/ai-runs";
import { checksRate, durationP95, percentile, reviewRate } from "./run-stats";

import type { AiRunCharts, AiRunFacets, AiRunKpis, AiRunSummary, ServiceRunCount } from "@contracts/ai-runs";
import type { RunBounds, RunFilters, RunReading } from "../interfaces/ai-run-types";

/** The run list (IKN-91): filters, headline numbers, and what the filter selects offer. Pure. */

export function matchesFilters(run: AiRunSummary, filters: RunFilters): boolean {
  if (filters.checks !== null && run.checks !== filters.checks) return false;
  if (filters.review !== null && run.review !== filters.review) return false;
  if (filters.prompt !== null && !run.prompts.includes(filters.prompt)) return false;
  if (filters.model !== null && run.model !== filters.model) return false;
  return true;
}

export function runKpis(runs: AiRunSummary[]): AiRunKpis {
  const durations = runs.filter((run) => run.state === RUN_STATE.completed).map((run) => run.durationUs);
  const inputTokens = runs.reduce((a, run) => a + run.inputTokens, 0);
  const outputTokens = runs.reduce((a, run) => a + run.outputTokens, 0);
  return {
    runs: runs.length,
    checksPassed: checksRate(runs),
    approved: reviewRate(runs, REVIEW.approve),
    rejected: reviewRate(runs, REVIEW.reject),
    durationP95Us: durationP95(runs),
    durationP50Us: percentile(durations, 0.5),
    durationMaxUs: durations.length > 0 ? Math.max(...durations) : null,
    tokens: inputTokens + outputTokens,
    inputTokens,
    outputTokens,
  };
}

/** The scatter keeps this many dots at most: past it the newest are drawn, and the payload says so. */
export const RUN_POINTS_CAP = 1000;

const DAY_MS = 86_400_000;

/** Runs per UTC day from the window's first day to its last, zeros included. */
const perDay = (runs: AiRunSummary[], window: RunBounds): number[] => {
  const first = Math.floor(window.from.getTime() / DAY_MS);
  const days = Math.max(1, Math.floor((window.to.getTime() - 1) / DAY_MS) - first + 1);
  const counts = Array.from({ length: days }, () => 0);
  for (const run of runs) {
    const day = Math.floor(run.startUs / 1000 / DAY_MS) - first;
    if (day >= 0 && day < days) counts[day] += 1;
  }
  return counts;
};

/** Passed / failed / no checks per service, busiest first; pending counts as no checks yet. */
const byService = (runs: AiRunSummary[]): ServiceRunCount[] => {
  const rows = new Map<string, ServiceRunCount>();
  for (const run of runs) {
    const row = rows.get(run.service) ?? { service: run.service, passed: 0, failed: 0, none: 0 };
    if (run.checks === CHECKS.passed) row.passed += 1;
    else if (run.checks === CHECKS.failed) row.failed += 1;
    else row.none += 1;
    rows.set(run.service, row);
  }
  const total = (row: ServiceRunCount) => row.passed + row.failed + row.none;
  return [...rows.values()].sort((a, b) => total(b) - total(a) || a.service.localeCompare(b.service));
};

/** The run list's charts (IKN-131), over every run the filters kept — never just the page. */
export function runCharts(runs: AiRunSummary[], window: RunBounds): AiRunCharts {
  const completed = runs.filter((run) => run.state === RUN_STATE.completed).sort((a, b) => b.startUs - a.startUs);
  return {
    runsPerDay: perDay(runs, window),
    byService: byService(runs),
    points: completed.slice(0, RUN_POINTS_CAP).map((run) => ({
      traceId: run.traceId,
      service: run.service,
      startUs: run.startUs,
      durationUs: run.durationUs,
      checks: run.checks,
    })),
    pointsCapped: completed.length > RUN_POINTS_CAP,
  };
}

const sortedDistinct = (values: Array<string | null>): string[] =>
  [...new Set(values.filter((v): v is string => v !== null))].sort((a, b) => a.localeCompare(b));

/** Facets come from every run in the window, not the filtered ones: a filter must be undoable from its own select. */
export function runFacets(readings: RunReading[]): AiRunFacets {
  const runs = readings.map((reading) => reading.summary);
  return {
    services: sortedDistinct(runs.map((run) => run.service)),
    prompts: sortedDistinct(runs.flatMap((run) => run.prompts)),
    models: sortedDistinct(runs.map((run) => run.model)),
  };
}
