/**
 * The topics and headers of ADR 0001 §3–4. `deploy/kafka/topics.sh` creates the topics; this is
 * the code's side of the same contract. `.v1` is part of the name: a breaking change to the message
 * is a new topic, never a rewrite of this one.
 */
export const KAFKA_TOPIC = {
  logs: "iknos.logs.v1",
  deadLetters: "iknos.logs.dlq.v1",
} as const;

/** The headers every record carries beside its JSON value. */
export const KAFKA_HEADER = {
  eventId: "event-id",
  host: "host",
  source: "source",
  /** On the dead-letter topic only: one of `DEAD_LETTER_REASON`. */
  reason: "reason",
  /** On the dead-letter topic only: what MySQL said, for `unstorable` (IKN-117). */
  error: "error",
  /** On the dead-letter topic only: where the record was in `iknos.logs.v1`, to find it or replay it. */
  sourcePartition: "source-partition",
  sourceOffset: "source-offset",
} as const;

/** Where a record was read: the `source` header. `pm2` and `nginx` are the tailer's sources' names. */
export const RECORD_SOURCE = {
  pm2: "pm2",
  nginx: "nginx",
  http: "http",
} as const;

/** The consumer groups of ADR 0001 §3. Each keeps its own offsets, which is what makes replay one reset. */
/**
 * Retention of both topics, as `deploy/kafka/topics.sh` asserts it (ADR 0001 §3). The client has no
 * `describeConfigs`, so the ingest page (IKN-144) shows this declared value; change both together.
 */
export const KAFKA_RETENTION_HOURS = 72;

export const KAFKA_GROUP = {
  writer: "iknos-writer",
  grouper: "iknos-grouper",
} as const;

/** Why a record went to the dead-letter topic: the `reason` header. */
export const DEAD_LETTER_REASON = {
  undecodable: "undecodable",
  noEventId: "no-event-id",
  /** Decoded and keyed, and refused by MySQL on its own after every retry (IKN-117). */
  unstorable: "unstorable",
} as const;
