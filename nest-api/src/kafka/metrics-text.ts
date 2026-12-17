import type { SelfMetrics } from "./interfaces/kafkaTypes";

/** The names the alert rules read (IKN-117). Kept here, beside the text that writes them. */
export const SELF_METRIC = {
  transport: "iknos_ingest_transport_info",
  writerLag: "iknos_kafka_writer_lag_messages",
  grouperLag: "iknos_kafka_grouper_lag_messages",
  deadLetters: "iknos_kafka_dead_letter_messages",
  stored: "iknos_kafka_writer_stored_total",
  duplicates: "iknos_kafka_writer_duplicates_total",
  deadLettered: "iknos_kafka_writer_dead_lettered_total",
  retries: "iknos_kafka_writer_retries_total",
} as const;

const GAUGE = "gauge";
const COUNTER = "counter";

const block = (name: string, help: string, kind: string, line: string) =>
  [`# HELP ${name} ${help}`, `# TYPE ${name} ${kind}`, line].join("\n");

/**
 * Iknos's own `/metrics`, in the Prometheus text format its scraper already reads (IKN-117). A
 * reading that is `null` is left out, never written as zero: the gauge rules then see no sample and
 * have no opinion, which is right for a broker nobody could ask.
 */
export function renderMetrics(metrics: SelfMetrics): string {
  const blocks = [
    block(
      SELF_METRIC.transport,
      "How ingested lines reach MySQL.",
      GAUGE,
      `${SELF_METRIC.transport}{transport="${metrics.transport}"} 1`,
    ),
  ];
  const { lag, writer } = metrics;
  if (lag?.writerLag != null)
    blocks.push(
      block(
        SELF_METRIC.writerLag,
        "Messages iknos-writer has not committed.",
        GAUGE,
        `${SELF_METRIC.writerLag} ${lag.writerLag}`,
      ),
    );
  if (lag?.grouperLag != null)
    blocks.push(
      block(
        SELF_METRIC.grouperLag,
        "Messages iknos-grouper has not committed.",
        GAUGE,
        `${SELF_METRIC.grouperLag} ${lag.grouperLag}`,
      ),
    );
  if (lag?.deadLetters != null)
    blocks.push(
      block(
        SELF_METRIC.deadLetters,
        "Messages kept in the dead-letter topic.",
        GAUGE,
        `${SELF_METRIC.deadLetters} ${lag.deadLetters}`,
      ),
    );
  if (writer !== null) {
    blocks.push(
      block(
        SELF_METRIC.stored,
        "Rows the writer consumer inserted.",
        COUNTER,
        `${SELF_METRIC.stored} ${writer.stored}`,
      ),
    );
    blocks.push(
      block(
        SELF_METRIC.duplicates,
        "Redelivered records absorbed by the unique key.",
        COUNTER,
        `${SELF_METRIC.duplicates} ${writer.duplicates}`,
      ),
    );
    blocks.push(
      block(
        SELF_METRIC.deadLettered,
        "Records sent to the dead-letter topic.",
        COUNTER,
        `${SELF_METRIC.deadLettered} ${writer.deadLettered}`,
      ),
    );
    blocks.push(
      block(
        SELF_METRIC.retries,
        "Batches that failed and were fetched again.",
        COUNTER,
        `${SELF_METRIC.retries} ${writer.retries}`,
      ),
    );
  }
  return `${blocks.join("\n")}\n`;
}
