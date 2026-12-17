import { INGEST_SKIP_MARKER } from "@common/logger";
import { RateWindow } from "@ingest/rate-window";
import { chunkMessages } from "./messages";

import type { ChunkSink } from "@ingest/interfaces/ingest-types";
import type { Chunk, OffsetRow } from "@ingest/writer";
import type { PublisherPorts } from "./interfaces/kafkaTypes";

/**
 * How many records may wait for the broker's ack before the tailer pauses. The same ceiling as the
 * direct writer's queue, with the opposite answer once it is reached: the direct writer drops, this
 * stops reading (ADR 0001 §7). The lines are still in the file, and `ingest_offset` says where.
 */
export const MAX_UNACKED_RECORDS = 20_000;

/** Records per `send`. Whole chunks are taken, so one larger than this still goes, alone. */
export const MAX_RECORDS_PER_SEND = 500;

/**
 * The tailer's chunks, to `iknos.logs.v1` (IKN-115).
 *
 * **The order is the point.** A chunk leaves the queue only once the broker has acked every record
 * in it, and its file offset is written only after that. A crash between the ack and the offset
 * re-reads the chunk on restart and publishes it again, under the same `event_id`s, which the writer
 * consumer stores once. A crash before the ack leaves the offset where it was. Neither loses a line.
 *
 * A failed send leaves the queue as it was and is retried on the next tick. Nothing is dropped: past
 * `MAX_UNACKED_RECORDS`, `hasRoom()` says no and the tailer waits.
 */
export class KafkaPublisher implements ChunkSink {
  private queue: Chunk[] = [];
  private queued = 0;
  private flushing = false;
  /** Offsets whose records are acked but which could not be written yet; retried before anything else. */
  private readonly unsaved = new Map<string, OffsetRow>();

  written = 0;
  /** Always 0 on this path; kept so the status route reads one shape. A nonzero value is a bug. */
  dropped = 0;
  degraded = 0;
  lastWrittenAt: Date | null = null;
  lagMs: number | null = null;
  readonly rate = new RateWindow();

  constructor(private readonly ports: PublisherPorts) {}

  get queuedRecords(): number {
    return this.queued;
  }

  hasRoom(): boolean {
    return this.queued < MAX_UNACKED_RECORDS;
  }

  submit(chunk: Chunk): void {
    if (chunk.records.length === 0) return;
    this.queue.push(chunk);
    this.queued += chunk.records.length;
  }

  /** Driven on the ingest service's interval. Latched: a slow broker must not stack sends. */
  async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      // Offsets left over from a failed write go first. Their failure does not stop publishing:
      // a MySQL that is down must not hold back reading, which is what the broker is for. Until
      // they are written, a restart re-reads and republishes a little more, under the same ids.
      await this.saveOffsets();
      if (this.queue.length === 0) return;

      const batch = this.takeBatch();
      const messages = batch.flatMap((chunk) => chunkMessages(chunk, this.ports.host));
      try {
        await this.ports.sender.send(messages);
      } catch (err) {
        // Straight to stderr with the marker, as the direct writer does: this path must not log its
        // own failure, ingest that line and fail on it again.
        process.stderr.write(`${INGEST_SKIP_MARKER} failed to publish batch: ${String(err)}\n`);
        return;
      }

      // Acked. The records are in the log, so the chunks leave the queue and their offsets may move.
      this.queue.splice(0, batch.length);
      const records = batch.flatMap((chunk) => chunk.records);
      this.queued -= records.length;
      for (const chunk of batch) this.unsaved.set(chunk.offset.filePath, chunk.offset);
      await this.saveOffsets();

      this.count(batch);
    } finally {
      this.flushing = false;
    }
  }

  private takeBatch(): Chunk[] {
    const batch: Chunk[] = [];
    let taken = 0;
    for (const chunk of this.queue) {
      if (taken > 0 && taken + chunk.records.length > MAX_RECORDS_PER_SEND) break;
      batch.push(chunk);
      taken += chunk.records.length;
    }
    return batch;
  }

  /** `true` once nothing is left unsaved. A failure keeps the offsets for the next tick. */
  private async saveOffsets(): Promise<boolean> {
    if (this.unsaved.size === 0) return true;
    const offsets = [...this.unsaved.values()];
    try {
      await this.ports.persistOffsets(offsets);
    } catch (err) {
      process.stderr.write(`${INGEST_SKIP_MARKER} failed to save file offsets: ${String(err)}\n`);
      return false;
    }
    // Only the ones written: a newer offset for the same file may have arrived meanwhile.
    for (const o of offsets) if (this.unsaved.get(o.filePath) === o) this.unsaved.delete(o.filePath);
    return true;
  }

  private count(batch: Chunk[]): void {
    const at = Date.now();
    let lines = 0;
    let newest = 0;
    for (const chunk of batch) {
      for (const record of chunk.records) {
        if (record.degraded) this.degraded += 1;
        newest = Math.max(newest, record.ts.getTime());
      }
      lines += chunk.records.length;
    }
    this.written += lines;
    this.lastWrittenAt = new Date(at);
    this.rate.record(
      at,
      lines,
      batch.reduce((sum, chunk) => sum + chunk.bytes, 0),
    );
    // As the direct writer measures it: how long from a line being emitted to it being safe.
    this.lagMs = Math.max(0, at - newest);
  }
}
