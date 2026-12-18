import type { PipelineTransport } from "@lib/collectorTypes";

/** Mirrors `nest-api/src/contracts/ingest-kafka.ts` (IKN-144). */
export type KafkaTopicRow = {
  name: string;
  partitions: number;
  kept: number;
  inPerSecond: number | null;
  retentionHours: number;
  lag: number | null;
};

export type KafkaGroupRow = { groupId: string; members: number; state: string; lag: number | null };

export type KafkaBucket = { t: string; produced: number | null; consumed: number | null; lag: number | null };

export type IngestKafka = {
  transport: PipelineTransport;
  readAt: string | null;
  brokers: number | null;
  writerLag: number | null;
  deadLetters: number | null;
  topics: KafkaTopicRow[];
  groups: KafkaGroupRow[];
  produced: number | null;
  consumed: number | null;
  stored: number | null;
  duplicates: number | null;
  deadLettered: number | null;
  series: KafkaBucket[];
  stepMs: number;
  lagAlert: number;
  meta: { tookMs: number };
};

/** The page's one-word verdict, and the tone of the sidebar's `lag N` badge. */
export const INGEST_HEALTH = { healthy: "healthy", lagging: "lagging", down: "down" } as const;
export type IngestHealth = (typeof INGEST_HEALTH)[keyof typeof INGEST_HEALTH];
