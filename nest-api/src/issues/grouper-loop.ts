import { INGEST_SKIP_MARKER } from "@common/logger";
import { toRow } from "@ingest/log-row";
import { EVENT_ID_BYTES } from "@kafka/event-id";
import { decodeRecord } from "@kafka/record-codec";
import { isTransientError, MAX_BATCH_ATTEMPTS } from "@kafka/retry";
import { KAFKA_HEADER } from "@kafka/topics";
import { ERROR_LEVEL } from "./error-fields";
import { countsAsIssue } from "./issue-fold";
import { coalesceStream, expireHeld } from "./stream-coalesce";

import type { IncomingBatch } from "@kafka/interfaces/kafkaTypes";
import type { Exception, GroupableRow } from "./coalesce";
import type { GrouperPorts, HeldException, StreamGrouping } from "./interfaces/issueTypes";

const HEX_ID = new RegExp(`^[0-9a-f]{${EVENT_ID_BYTES * 2}}$`);

/** What the loop keeps per partition between batches: the held exceptions and how far it has read. */
type PartitionState = { held: HeldException[]; nextOffset: bigint };

/**
 * One partition's batch into `issue` (IKN-118), the stream twin of the table pass.
 *
 * 1. Error records become rows; anything the writer would dead-letter is skipped here (the writer
 *    is the one that dead-letters it).
 * 2. `coalesceStream` rejoins stacks across batches, holding each service's last exception.
 * 3. What it closed is counted **in one transaction with its event ids** (`ports.count`): an id
 *    already in `grouped_event` is not counted again. That is what makes a redelivered batch, or a
 *    line the producer re-published, count once.
 * 4. **Then** the Kafka offset is committed — never past a held exception: if the process stops,
 *    the held exception's records come back, and step 3 absorbs what was already counted.
 *
 * Calls are serialised: the idle flush and a batch never interleave on the same state.
 */
export class GrouperLoop {
  /** Exceptions counted as new occurrences. */
  counted = 0;
  /** Exceptions delivered again and absorbed by `grouped_event`. */
  duplicates = 0;
  retries = 0;
  failuresInARow = 0;
  /** Batches whose grouping was given up after the attempts: their counts are missing, the rows are not. */
  skipped = 0;

  private readonly partitions = new Map<number, PartitionState>();
  private readonly attempts = new Map<string, number>();
  private chain: Promise<void> = Promise.resolve();

  constructor(private readonly ports: GrouperPorts) {}

  handle(batch: IncomingBatch, now: number): Promise<void> {
    return this.serial(async () => {
      try {
        await this.process(batch, now);
        this.failuresInARow = 0;
      } catch (err) {
        this.retries += 1;
        this.failuresInARow += 1;
        throw err;
      }
    });
  }

  /** Counts the held exceptions nothing joined in time, on partitions that went quiet. */
  flushIdle(now: number): Promise<void> {
    return this.serial(async () => {
      for (const [partition, state] of this.partitions) {
        const grouping = expireHeld(state.held, now);
        if (grouping.closed.length === 0) continue;
        await this.apply(partition, grouping, state.nextOffset);
      }
    });
  }

  /** Forgets everything held: a rebuild starts the topic over. */
  reset(): Promise<void> {
    return this.serial(async () => {
      this.partitions.clear();
      this.attempts.clear();
    });
  }

  private serial(work: () => Promise<void>): Promise<void> {
    const run = this.chain.then(work);
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async process(batch: IncomingBatch, now: number): Promise<void> {
    if (batch.messages.length === 0) return;
    const { partition } = batch;
    const rows: GroupableRow[] = [];
    for (const message of batch.messages) {
      const record = message.value === null ? null : decodeRecord(message.value);
      const id = message.headers[KAFKA_HEADER.eventId];
      if (record === null || id === undefined || !HEX_ID.test(id) || record.level < ERROR_LEVEL) continue;
      // Clamped exactly as the row in `log_entry` is, so both groupers fingerprint the same text.
      const row = toRow(record);
      rows.push({
        id: BigInt(message.offset),
        ts: row.ts,
        service: row.service,
        level: row.level,
        levelName: row.levelName,
        message: row.message,
        traceId: row.traceId,
        attrs: record.attrs,
        eventId: Buffer.from(id, "hex"),
      });
    }

    const before = this.partitions.get(partition)?.held ?? [];
    const grouping = coalesceStream(rows, before, now);
    const last = BigInt(batch.messages[batch.messages.length - 1].offset);
    const key = `${partition}:${batch.messages[0].offset}`;

    try {
      await this.apply(partition, grouping, last + 1n);
      this.attempts.delete(key);
    } catch (err) {
      if (isTransientError(err)) throw err;
      const attempts = (this.attempts.get(key) ?? 0) + 1;
      this.attempts.set(key, attempts);
      if (attempts < MAX_BATCH_ATTEMPTS) throw err;
      // Issues are derived data: `log_entry` holds every row, and a rebuild recounts them. Giving
      // up a batch's counts is better than stopping grouping for every app behind it.
      process.stderr.write(
        `${INGEST_SKIP_MARKER} grouper consumer: batch ${key} not grouped after ${attempts} attempts: ${String(err)}\n`,
      );
      this.skipped += 1;
      this.attempts.delete(key);
      await this.apply(partition, { closed: [], held: grouping.held }, last + 1n);
    }
  }

  /** Count what closed, remember what is held, commit up to the oldest held record. */
  private async apply(partition: number, grouping: StreamGrouping, nextOffset: bigint): Promise<void> {
    const countable: Exception[] = grouping.closed.filter((e) => e.head.eventId !== undefined && countsAsIssue(e));
    const fresh = countable.length === 0 ? 0 : await this.ports.count(countable);

    const oldestHeld = grouping.held.reduce<bigint | null>(
      (min, h) => (min === null || h.exception.head.id < min ? h.exception.head.id : min),
      null,
    );
    await this.ports.commit(partition, (oldestHeld ?? nextOffset).toString());

    this.partitions.set(partition, { held: grouping.held, nextOffset });
    this.counted += fresh;
    this.duplicates += countable.length - fresh;
  }
}
