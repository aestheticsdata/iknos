import { fileEventId, httpEventId } from "./event-id";
import { encodeRecord } from "./record-codec";
import { KAFKA_HEADER, RECORD_SOURCE } from "./topics";

import type { LogRecord } from "@ingest/log-record";
import type { Chunk } from "@ingest/writer";
import type { OutgoingMessage } from "./interfaces/kafkaTypes";

/**
 * A tailer's chunk as the records the broker receives (ADR 0001 §3–5). Keyed by service, so one
 * service's lines keep their order inside one partition, which is what `coalesce` needs to rejoin a
 * stack. Each carries its `event_id` (hex), the host that read it and the source.
 */
export function chunkMessages(chunk: Chunk, host: string): OutgoingMessage[] {
  const { dev, inode } = chunk.offset;
  return chunk.records.map((record, i) => ({
    key: record.service,
    value: encodeRecord(record),
    headers: {
      [KAFKA_HEADER.eventId]: fileEventId({ host, dev, inode, start: chunk.starts[i] }).toString("hex"),
      [KAFKA_HEADER.host]: host,
      [KAFKA_HEADER.source]: chunk.source,
    },
  }));
}

/** One posted event, with the client's `event.id` when it sent one. */
export function httpMessage(record: LogRecord, at: { host: string; clientId: string | null }): OutgoingMessage {
  return {
    key: record.service,
    value: encodeRecord(record),
    headers: {
      [KAFKA_HEADER.eventId]: httpEventId(record.service, at.clientId).toString("hex"),
      [KAFKA_HEADER.host]: at.host,
      [KAFKA_HEADER.source]: RECORD_SOURCE.http,
    },
  };
}
