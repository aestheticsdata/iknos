import type { OffsetRow } from "@ingest/writer";
import type { RECORD_SOURCE } from "../topics";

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
