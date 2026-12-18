/**
 * `GET /api/collector/kafka` — the ingest page (IKN-144): the Kafka pipeline now and over the last
 * 24 h. Live figures come from the broker (read every 15 s by `KafkaLagService`), history from
 * Iknos's own self-metrics as its scraper stored them. Mirrored by the front's `lib/ingestTypes.ts`.
 */
export type KafkaTopicRow = {
  name: string;
  partitions: number;
  /** Messages still held (all partitions). */
  kept: number;
  /** Messages written per second over the last hour, from the history; null before any. */
  inPerSecond: number | null;
  retentionHours: number;
  /** The writer's lag on the logs topic; null for the dead-letter topic, which nobody consumes. */
  lag: number | null;
};

export type KafkaGroupRow = { groupId: string; members: number; state: string; lag: number | null };

/** One 5-minute bucket. `null` where no sample fell in it (a gap is drawn as a gap). */
export type KafkaBucket = {
  t: string;
  produced: number | null;
  consumed: number | null;
  lag: number | null;
};

export type IngestKafka = {
  /** `direct`: no Kafka between the collector and MySQL — the page says so and shows nothing else. */
  transport: "kafka" | "direct";
  /** When the broker was last read; null if it never answered. */
  readAt: string | null;
  brokers: number | null;
  writerLag: number | null;
  deadLetters: number | null;
  topics: KafkaTopicRow[];
  groups: KafkaGroupRow[];
  /** Totals over the window. */
  produced: number | null;
  consumed: number | null;
  stored: number | null;
  duplicates: number | null;
  deadLettered: number | null;
  /** Oldest first, `stepMs` apart. */
  series: KafkaBucket[];
  stepMs: number;
  /** The `kafka_writer_lag` rule's threshold, drawn on the lag chart. */
  lagAlert: number;
  meta: { tookMs: number };
};
