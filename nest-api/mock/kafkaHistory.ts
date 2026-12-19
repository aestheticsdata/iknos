import { SELF_METRIC, SELF_SERVICE } from "@kafka/metrics-text";
import { labelsHash } from "../src/scrape/labels-hash";

/**
 * The ingest page's 24 h (IKN-144) for the mock world: Iknos's own self-metrics, as its scraper
 * would have stored them every 30 s, around `endMs`. The page reads nothing else for its
 * charts, so without these the Kafka screen of a freshly loaded laptop is a pipeline with no past.
 *
 * The story: a fleet that writes ~4–11 lines a second on a day's rhythm (quiet at night, busy in
 * the afternoon), the writer a few hundred messages behind, and one episode nine hours back where
 * MySQL slowed and the lag climbed to ~3 200 — past half of the 5 000 alert line, never over it —
 * before the writer caught up. Deterministic: the same `endMs` gives the same rows.
 */

const STEP_MS = 30_000;
const WINDOW_MS = 24 * 3_600_000;
/** Written ahead of the load too: nothing scrapes Iknos itself on a laptop, so the chart would stop
 * at the load's minute — readings dated later stay invisible until their time comes. */
const AHEAD_MS = 8 * 3_600_000;
const HOUR_MS = 3_600_000;

type SampleRow = {
  ts: Date;
  service: string;
  name: string;
  labels: Record<string, string> | undefined;
  labelsHash: string;
  value: number;
};

/** A seeded PRNG (mulberry32), so two loads draw the same jitter. */
const random = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Lines a second at a wall-clock hour: a trough at 04:00, a peak at 16:00. */
const rateAt = (ms: number) => {
  const hour = new Date(ms).getHours() + new Date(ms).getMinutes() / 60;
  return 7.5 - 3.5 * Math.cos(((hour - 4) / 24) * 2 * Math.PI);
};

/** The writer's lag: a few hundred messages, and the episode nine hours back. */
const lagAt = (ago: number, jitter: number) => {
  const centre = 9 * HOUR_MS;
  const spread = 25 * 60_000;
  const episode = 3_000 * Math.exp(-(((ago - centre) / spread) ** 2));
  return Math.round(120 + 180 * jitter + episode);
};

export function kafkaHistoryRows(endMs: number): SampleRow[] {
  const draw = random(144);
  const hash = labelsHash(undefined);
  const rows: SampleRow[] = [];
  const row = (ts: Date, name: string, value: number) =>
    rows.push({ ts, service: SELF_SERVICE, name, labels: undefined, labelsHash: hash, value });

  let endOffset = 18_400_000;
  let duplicates = 0;
  for (let t = endMs - WINDOW_MS; t < endMs + AHEAD_MS; t += STEP_MS) {
    const ago = endMs - t;
    endOffset += Math.round(rateAt(t) * (STEP_MS / 1000) * (0.85 + 0.3 * draw()));
    const lag = lagAt(ago, draw());
    const committed = endOffset - lag;
    // A handful of redeliveries as the writer caught up after the episode, dropped by INSERT IGNORE.
    if (ago < 9 * HOUR_MS && ago > 8.5 * HOUR_MS && draw() < 0.3) duplicates += 1 + Math.floor(draw() * 4);
    const ts = new Date(t);
    row(ts, SELF_METRIC.logsEndOffset, endOffset);
    row(ts, SELF_METRIC.writerCommitted, committed);
    row(ts, SELF_METRIC.writerLag, lag);
    row(ts, SELF_METRIC.stored, committed - duplicates);
    row(ts, SELF_METRIC.duplicates, duplicates);
    row(ts, SELF_METRIC.deadLettered, 0);
  }
  return rows;
}
