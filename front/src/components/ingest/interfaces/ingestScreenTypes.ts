import type { IngestKafka, KafkaGroupRow, KafkaTopicRow } from "@lib/interfaces/ingestKafkaTypes";

export type IngestViewProps = {
  /** Enabled services in the registry: the pipeline's sources. */
  sources: number;
};

export type IngestReadingProps = {
  data: IngestKafka;
  sources: number;
};

export type IngestChartsProps = {
  data: IngestKafka;
};

export type PipelineCardProps = {
  label: string;
  value: string;
  detail: string;
  /** The rate flowing out to the next card, drawn on the arrow; null on the last card. */
  rate: string | null;
  tone?: PipelineTone;
};

export type TopicsTableProps = { topics: KafkaTopicRow[] };

export type GroupsTableProps = { groups: KafkaGroupRow[] };

/** A pipeline card's figure: as expected, worth a look, or wrong. */
export const PIPELINE_TONE = { ok: "ok", warn: "warn", bad: "bad" } as const;
export type PipelineTone = (typeof PIPELINE_TONE)[keyof typeof PIPELINE_TONE];
