import type { KafkaBucket } from "@contracts/ingest-kafka";

/** One self-metric's highest reading in one bucket; `bucket` is the bucket's start, epoch ms. */
export type HistoryRow = { bucket: number; name: string; value: number };

export type KafkaHistory = {
  series: KafkaBucket[];
  produced: number | null;
  consumed: number | null;
  stored: number | null;
  duplicates: number | null;
  deadLettered: number | null;
};
