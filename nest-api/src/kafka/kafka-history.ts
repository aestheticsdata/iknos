import { SELF_METRIC } from "./metrics-text";

import type { KafkaBucket } from "@contracts/ingest-kafka";
import type { HistoryRow, KafkaHistory } from "./interfaces/kafkaHistoryTypes";

/**
 * The ingest page's 24 h (IKN-144), from Iknos's own self-metrics. Every row is one bucket's highest
 * reading of one metric. Offsets and counters only grow, so the difference between two buckets is
 * what happened in the later one; a counter that went down was reset by a restart, and the new
 * reading is then the whole of it.
 */

/** What grew between two readings of a counter, a restart (`after < before`) counting from zero. */
export const grewBy = (before: number, after: number) => (after >= before ? after - before : after);

/** Σ growth over a series of counter readings, oldest first; null with fewer than two readings. */
export const totalGrowth = (readings: readonly number[]) =>
  readings.length < 2 ? null : readings.slice(1).reduce((sum, value, i) => sum + grewBy(readings[i], value), 0);

type Grid = { from: number; to: number; stepMs: number };

/** The buckets of the window, each with the per-bucket growth of the offsets and the worst lag. */
export function kafkaHistory(rows: readonly HistoryRow[], grid: Grid): KafkaHistory {
  const byName = new Map<string, Map<number, number>>();
  for (const row of rows) {
    const series = byName.get(row.name) ?? new Map<number, number>();
    series.set(row.bucket, row.value);
    byName.set(row.name, series);
  }
  const of = (name: string) => byName.get(name) ?? new Map<number, number>();
  const ordered = (name: string) => [...of(name).entries()].sort(([a], [b]) => a - b).map(([, v]) => v);

  const growth = (name: string, bucket: number) => {
    const series = of(name);
    const now = series.get(bucket);
    const before = series.get(bucket - grid.stepMs);
    return now === undefined || before === undefined ? null : grewBy(before, now);
  };

  const series: KafkaBucket[] = [];
  for (let t = Math.floor(grid.from / grid.stepMs) * grid.stepMs; t < grid.to; t += grid.stepMs) {
    series.push({
      t: new Date(t).toISOString(),
      produced: growth(SELF_METRIC.logsEndOffset, t),
      consumed: growth(SELF_METRIC.writerCommitted, t),
      lag: of(SELF_METRIC.writerLag).get(t) ?? null,
    });
  }

  return {
    series,
    produced: totalGrowth(ordered(SELF_METRIC.logsEndOffset)),
    consumed: totalGrowth(ordered(SELF_METRIC.writerCommitted)),
    stored: totalGrowth(ordered(SELF_METRIC.stored)),
    duplicates: totalGrowth(ordered(SELF_METRIC.duplicates)),
    deadLettered: totalGrowth(ordered(SELF_METRIC.deadLettered)),
  };
}

/** Messages per second written to the logs topic over the newest `spanMs` of the history. */
export function inPerSecond(series: readonly KafkaBucket[], spanMs: number, stepMs: number): number | null {
  const recent = series.slice(-Math.max(1, Math.round(spanMs / stepMs))).filter((b) => b.produced !== null);
  if (recent.length === 0) return null;
  return recent.reduce((sum, b) => sum + (b.produced ?? 0), 0) / ((recent.length * stepMs) / 1000);
}
