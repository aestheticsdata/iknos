import type { LogRecord } from "@ingest/log-record";
import type { OffsetRow } from "@ingest/writer";
import type { DEAD_LETTER_REASON, KAFKA_TOPIC, RECORD_SOURCE } from "../topics";

export type RecordSource = (typeof RECORD_SOURCE)[keyof typeof RECORD_SOURCE];

/** Where in which file a record's first line starts: what a file record's `event_id` is made of. */
export type FilePosition = { host: string; dev: bigint; inode: bigint; start: bigint };

/** One record as it goes to the broker. The value is the encoded `LogRecord`. */
export type OutgoingMessage = { key: string; value: string; headers: Record<string, string> };

/** What a publisher needs from the producer: send, and resolve only once the broker acked all. */
export type MessageSender = { send: (messages: OutgoingMessage[]) => Promise<void> };

/** What the publisher needs besides the broker: the host it reads, and where file offsets go. */
export type PublisherPorts = {
  sender: MessageSender;
  persistOffsets: (offsets: OffsetRow[]) => Promise<void>;
  host: string;
};

/** The broker list, and the client id that names this host in the broker's logs. */
export type ProducerSettings = { brokers: string[]; clientId: string };

export type DeadLetterReason = (typeof DEAD_LETTER_REASON)[keyof typeof DEAD_LETTER_REASON];

/** One record as the writer consumer receives it, from one partition. */
export type IncomingMessage = {
  offset: string;
  key: string | null;
  value: string | null;
  headers: Record<string, string>;
};

/** One fetch from one partition, in offset order. */
export type IncomingBatch = { partition: number; messages: IncomingMessage[] };

/** A record ready for `log_entry`, with the id that makes storing it twice a no-op. */
export type KeyedRecord = { record: LogRecord; eventId: Buffer };

/** A message the consumer cannot store, on its way to the dead-letter topic. */
export type DeadLetter = { message: IncomingMessage; reason: DeadLetterReason };

/** What the writer loop needs around it: MySQL, the broker's offsets, the DLQ and the live tail. */
export type WriterPorts = {
  /** INSERT IGNORE on `(event_id, ts)`; resolves to the rows actually inserted. */
  store: (records: KeyedRecord[]) => Promise<number>;
  /** The next offset to read on this partition, committed to the group. */
  commit: (partition: number, nextOffset: string) => Promise<void>;
  deadLetter: (letters: DeadLetter[]) => Promise<void>;
  emit: (record: LogRecord) => void;
};

export type KafkaTopic = (typeof KAFKA_TOPIC)[keyof typeof KAFKA_TOPIC];
