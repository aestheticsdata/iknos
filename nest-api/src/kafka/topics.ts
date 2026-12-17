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
} as const;

/** Where a record was read: the `source` header. `pm2` and `nginx` are the tailer's sources' names. */
export const RECORD_SOURCE = {
  pm2: "pm2",
  nginx: "nginx",
  http: "http",
} as const;
