/**
 * How a log line travels from where it is read to `log_entry` (IKN-115, ADR 0001 §9).
 *
 * `direct` is the path Iknos has always had: the writer commits rows and file offsets in one MySQL
 * transaction. `kafka` publishes the rows to `iknos.logs.v1` and persists the file offsets once the
 * broker has acked; the `iknos-writer` consumer stores them. Each host chooses on its own, and a
 * mix is safe: rows from a `direct` host carry no `event_id`, which the unique key lets through.
 */
export const INGEST_TRANSPORT = {
  direct: "direct",
  kafka: "kafka",
} as const;

/** The broker on loopback (ks-5-canada, or ks-b through iknos-tunnel, or `pnpm kafka:dev`). */
export const DEFAULT_KAFKA_BROKER = "127.0.0.1:6902";
