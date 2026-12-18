import type { IngestTransport } from "@config/interfaces/transport-types";
import type { LogRecord } from "@ingest/log-record";
import type { OffsetRow } from "@ingest/writer";
import type { DEAD_LETTER_REASON, KAFKA_GROUP, KAFKA_TOPIC, RECORD_SOURCE } from "../topics";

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

/** A record ready for `log_entry`, with the id that makes storing it twice a no-op, and its message. */
export type KeyedRecord = { record: LogRecord; eventId: Buffer; message: IncomingMessage };

/** A message the consumer cannot store, on its way to the dead-letter topic, and from where. */
export type DeadLetter = { message: IncomingMessage; partition: number; reason: DeadLetterReason; error?: string };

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

export type KafkaGroup = (typeof KAFKA_GROUP)[keyof typeof KAFKA_GROUP];

/** One partition's offsets in a topic: the first still kept, and the next to be written. */
export type PartitionWatermark = { partition: number; low: bigint; high: bigint };

/** A group's committed offset on one partition; `null` when the group has never committed there. */
export type CommittedOffset = { partition: number; offset: bigint | null };

/** One topic as the ingest page shows it (IKN-144). */
export type TopicDetail = {
  name: KafkaTopic;
  partitions: number;
  /** Messages still held, all partitions. */
  kept: number;
  /** Σ high watermark: every message ever written; its difference over time is the produce rate. */
  endOffset: number;
};

/** One consumer group (IKN-144). `state` is librdkafka's as a lower-case word (`stable`, `empty`…). */
export type GroupDetail = { groupId: KafkaGroup; members: number; state: string; lag: number | null };

export type KafkaDetail = { brokers: number; topics: TopicDetail[]; groups: GroupDetail[] };

/**
 * The pipeline seen from the broker (IKN-117). `null` fields are "not read yet" or "broker not
 * answering", never zero: a lag of zero is a claim.
 */
export type LagSnapshot = {
  /** Messages in `iknos.logs.v1` the writer group has not committed yet. */
  writerLag: number | null;
  /** Messages in `iknos.logs.v1` the grouper group has not committed yet (IKN-118). */
  grouperLag: number | null;
  /** Messages kept in the dead-letter topic (72 h retention): anything above zero is a fault. */
  deadLetters: number | null;
  /** Σ end offset of the logs topic, and Σ of what `iknos-writer` committed on it (IKN-144). */
  logsEndOffset: number | null;
  writerCommitted: number | null;
  /** Topics, groups and brokers for the ingest page (IKN-144). */
  detail: KafkaDetail | null;
  readAt: Date | null;
};

/** The writer consumer's counters since the process started. */
export type WriterCounters = { stored: number; duplicates: number; deadLettered: number; retries: number };

/** Everything Iknos's own `/metrics` says about its pipeline (IKN-117). */
export type SelfMetrics = {
  transport: IngestTransport;
  /** `null` on `direct`, where there is no broker to ask. */
  lag: LagSnapshot | null;
  /** `null` on `direct`, and on a host that runs no writer consumer. */
  writer: WriterCounters | null;
};
