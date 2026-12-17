import { INGEST_SKIP_MARKER } from "@common/logger";
import { DEFAULT_HOST } from "@config/role";
import { toRow } from "./log-row";
import { RateWindow } from "./rate-window";

import type { PrismaService } from "@db/prisma.service";
import type { LogRecord } from "./log-record";

const MAX_ROWS_PER_FLUSH = 200;
export const FLUSH_INTERVAL_MS = 500;

/**
 * The ceiling that keeps a log burst from becoming an OOM. Node has no bounded channel to lean
 * on, so this is checked by hand on every push — losing log lines beats taking the host down
 * with MySQL behind it.
 */
export const MAX_QUEUED_RECORDS = 20_000;

/** `host` is the collector's label (IKN-122); absent, the offset is `DEFAULT_HOST`'s. */
export type OffsetRow = { filePath: string; dev: bigint; inode: bigint; byteOffset: bigint; host?: string };

/**
 * What the tailer hands over: records, the offset that accounts for exactly them, and the number
 * of bytes those lines occupied on disk.
 *
 * `bytes` is the read side's own measurement rather than anything recomputed from the records —
 * the parser drops blank lines and health-probe noise, and clamps long messages, so adding the
 * stored messages back up would report a volume well under what the disk actually served. It is
 * required rather than optional so that a future caller cannot silently halve the ingest card.
 */
export type Chunk = {
  records: LogRecord[];
  offset: OffsetRow;
  bytes: number;
  /**
   * Where each record's first line starts in the file, one per record (IKN-115). A record's
   * `event_id` is made of it on the Kafka path; the direct path does not read it.
   */
  starts: bigint[];
  /** The `Source` that read it, `pm2` or `nginx`: the record's `source` header on the Kafka path. */
  source: string;
};

/** The one method the writer needs from the live tail. `LogBus` satisfies it structurally. */
export type RecordSink = { emit: (record: LogRecord) => void };

/**
 * Rows and the offsets that account for them, in one transaction. That atomicity — not careful
 * ordering — is what gives no-loss-no-duplicate across a crash: the offset can never run ahead
 * of the data, so a restart re-reads exactly the bytes whose rows never landed.
 */
export async function persistBatch(db: PrismaService, records: LogRecord[], offsets: OffsetRow[]): Promise<void> {
  if (records.length === 0 && offsets.length === 0) return;

  await db.$transaction([
    db.logEntry.createMany({ data: records.map(toRow) }),
    ...offsets.map((o) => {
      const host = o.host ?? DEFAULT_HOST;
      return db.ingestOffset.upsert({
        where: { host_filePath: { host, filePath: o.filePath } },
        create: { host, filePath: o.filePath, dev: o.dev, inode: o.inode, byteOffset: o.byteOffset },
        update: { dev: o.dev, inode: o.inode, byteOffset: o.byteOffset },
      });
    }),
  ]);
}

/**
 * The bounded queue between the tailer and the database.
 *
 * Queued as **chunks, never a flat record list**: an offset may only be committed alongside the
 * records it accounts for. A flat queue with a latest-offset map would commit an offset covering
 * rows still in memory — and a crash right there loses them, silently, which is the one failure
 * this whole module exists to rule out.
 */
export class Writer {
  private queue: Chunk[] = [];
  private queued = 0;

  /** Lines abandoned under backpressure. */
  dropped = 0;

  // Read by GET /api/collector/status. Held in memory on purpose: a status route that queries
  // MySQL goes silent exactly when MySQL is the problem — the one moment anybody looks at it.
  written = 0;
  lastWrittenAt: Date | null = null;

  /** Lines whose JSON could not be read and which were stored as plain text (IKN-24). */
  degraded = 0;

  /** The last hour of throughput, for the rail's `INGEST · 60m` sparkline. */
  readonly rate = new RateWindow();

  /**
   * How far behind the pipeline was at the last flush: the gap between the newest line in the
   * batch and the moment its transaction committed. `null` until something has been written.
   *
   * **Measured at write time, never against `now`.** The obvious formula — now minus the newest
   * line's timestamp — climbs on its own the moment ks-b goes quiet, so a host doing nothing at
   * four in the morning would show a lag of hours and paint the pastille amber for a collector
   * that is perfectly healthy. What this number answers is "when a line is emitted, how long
   * until I can see it", and that answer does not change while nothing is being emitted.
   *
   * Liveness is a separate question with a separate signal — `Tailer.lastPollAt` — precisely
   * because conflating the two is what produces an alarm nobody believes.
   */
  lagMs: number | null = null;

  constructor(
    private readonly db: { persist: (records: LogRecord[], offsets: OffsetRow[]) => Promise<void> },
    private readonly bus?: RecordSink,
  ) {}

  get queuedRecords(): number {
    return this.queued;
  }

  /**
   * Always: the direct path never pauses the tailer, it drops past `MAX_QUEUED_RECORDS` instead,
   * because MySQL is its only buffer. The Kafka path answers otherwise (ADR 0001 §7).
   */
  hasRoom(): boolean {
    return true;
  }

  submit(chunk: Chunk): void {
    const room = MAX_QUEUED_RECORDS - this.queued;

    let records = chunk.records;
    let bytes = chunk.bytes;
    if (records.length > room) {
      const kept = Math.max(room, 0);
      this.dropped += records.length - kept;
      // Pro-rated, because the chunk's byte span covers lines that are about to be thrown away.
      // Exact byte accounting per line would mean carrying a length on every record for a number
      // that is only ever wrong during an overflow — the one moment when the counter being read
      // is `dropped`, not this one.
      bytes = records.length === 0 ? 0 : Math.round((bytes * kept) / records.length);
      records = records.slice(0, kept);
    }
    if (records.length === 0) return;

    // The offset still advances past dropped lines: the tailer's read head already has, so
    // holding the offset back would not save them — it would only re-ingest their neighbours
    // as duplicates after a restart. Dropped means dropped, and counted.
    this.queue.push({ ...chunk, records, starts: chunk.starts.slice(0, records.length), bytes });
    this.queued += records.length;
  }

  /**
   * Drains whole chunks up to ~MAX_ROWS_PER_FLUSH records — always at least one, so a chunk
   * larger than the budget still moves. Driven on a 500 ms interval by the ingest service.
   */
  async flush(): Promise<void> {
    if (this.queue.length === 0) return;

    const batch: Chunk[] = [];
    let taken = 0;
    while (this.queue.length > 0 && (taken === 0 || taken + this.queue[0].records.length <= MAX_ROWS_PER_FLUSH)) {
      const chunk = this.queue.shift() as Chunk;
      batch.push(chunk);
      taken += chunk.records.length;
    }

    const records = batch.flatMap((c) => c.records);
    // Latest offset per file within the batch — later chunks supersede earlier ones.
    const byFile = new Map<string, OffsetRow>();
    for (const c of batch) byFile.set(c.offset.filePath, c.offset);

    try {
      await this.db.persist(records, [...byFile.values()]);
    } catch (err) {
      // Straight to stderr with the marker, never through the logger: this is the path that
      // would otherwise log its own failure, ingest that log and fail again. The chunks go back
      // to the front of the queue — persist only fails on connectivity now that rows are clamped
      // to their columns, so the retry on the next tick is the recovery, not a loop.
      this.queue.unshift(...batch);
      process.stderr.write(`${INGEST_SKIP_MARKER} failed to write batch: ${String(err)}\n`);
      return;
    }

    this.queued -= records.length;
    this.written += records.length;

    // Everything below is counted only on the success path. A failed batch goes back to the front
    // of the queue and is counted when it lands, so counting it here would double it — and would
    // draw a rising ingest line through an outage in which nothing was being stored at all.
    const at = Date.now();
    this.lastWrittenAt = new Date(at);
    this.rate.record(
      at,
      records.length,
      batch.reduce((sum, c) => sum + c.bytes, 0),
    );

    let newest = 0;
    for (const r of records) {
      if (r.degraded) this.degraded += 1;
      newest = Math.max(newest, r.ts.getTime());
      // Publish only after the commit, so live tail never shows a rolled-back row.
      this.bus?.emit(r);
    }
    // Clamped at zero: a service whose clock runs fast, or one stamping its own future, would
    // otherwise report negative lag — which renders as a collector that is ahead of time.
    this.lagMs = Math.max(0, at - newest);
  }
}
