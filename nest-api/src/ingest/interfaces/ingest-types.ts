import type { KafkaProducer } from "@kafka/kafka-producer";
import type { ContainerLogSpool } from "../container-log-spool";
import type { RateWindow } from "../rate-window";
import type { Source } from "../source";
import type { Chunk } from "../writer";

/** What one host's collector reads, and the host label its offsets are stored under (IKN-122). */
export type CollectorSpec = {
  sources: Source[];
  host: string;
  /**
   * IKN-115. `null` on the direct path; on the Kafka path, the process's producer, which the
   * tailer's chunks go to and which is closed on shutdown.
   */
  producer: KafkaProducer | null;
  /** CAR-30. Copies the containers' logs to files. `null` on a host that runs none. */
  spool: ContainerLogSpool | null;
};

/** One line off the `LineBuffer`, and the bytes it occupied in the file, newline included. */
export type LineSpan = { line: string; bytes: number };

/** A line and the byte offset in its file where it starts (IKN-115). */
export type PositionedLine = { text: string; start: bigint };

/**
 * Where the tailer's chunks go (IKN-115): the direct `Writer`, or the Kafka publisher. The same
 * counters either way, because `GET /api/collector/status` and the rail read them without knowing
 * which path is running.
 */
export type ChunkSink = {
  submit: (chunk: Chunk) => void;
  flush: () => Promise<void>;
  /** `false` pauses the tailer: the file waits on disk instead of in memory. */
  hasRoom: () => boolean;
  readonly queuedRecords: number;
  written: number;
  dropped: number;
  degraded: number;
  lagMs: number | null;
  lastWrittenAt: Date | null;
  readonly rate: RateWindow;
};
