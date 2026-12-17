import { EVENT_ID_BYTES } from "./event-id";
import { decodeRecord } from "./record-codec";
import { isTransientError, MAX_BATCH_ATTEMPTS } from "./retry";
import { DEAD_LETTER_REASON, KAFKA_HEADER } from "./topics";

import type { DeadLetter, IncomingBatch, KeyedRecord, WriterPorts } from "./interfaces/kafkaTypes";

const HEX_ID = new RegExp(`^[0-9a-f]{${EVENT_ID_BYTES * 2}}$`);

/**
 * One partition's batch into `log_entry` (IKN-116). This is where "no loss, no duplicate" is rebuilt
 * once a transaction no longer spans reading and storing (ADR 0001 §6):
 *
 * 1. Records that cannot be stored (no JSON record, no valid `event_id`) go to the dead-letter topic
 *    first. Skipping them silently would be a loss; retrying them forever would stop the partition.
 * 2. The rest are inserted with INSERT IGNORE on `(event_id, ts)`: a redelivery or a replay inserts
 *    nothing.
 * 3. **Only then** is the Kafka offset committed. A crash before it redelivers the batch, and step 2
 *    makes that harmless. A failure in 1 or 2 throws before the commit, so the offset stays where it
 *    was and the batch comes back.
 * 4. After the commit the records go to the live tail, never before: it must not show a line a
 *    rollback un-writes (ADR 0001 §8). A redelivered record can show twice on a screen already open;
 *    it is never stored twice.
 *
 * **When MySQL refuses (IKN-117).** A transient failure (see `retry.ts`) throws: nothing is
 * committed and the batch comes back after a backoff, for as long as the outage lasts. Any other
 * failure is retried `MAX_BATCH_ATTEMPTS` times as a whole, then the batch is stored one record at
 * a time: what MySQL still refuses alone goes to the dead-letter topic with the error and its
 * partition and offset, and the rest is stored and committed. One bad line must not stop ingestion
 * for every app — the same reasoning as the clamping in `log-row.ts`.
 *
 * Except when **nothing** in a batch of several can be stored: that is the database, not the
 * records, and dead-lettering the lot would empty the partition into the DLQ. It throws instead.
 */
const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 500);

export class WriterLoop {
  /** Rows inserted. Read by the self-metrics route (IKN-117). */
  stored = 0;
  /** Records delivered again and absorbed by the unique key. */
  duplicates = 0;
  deadLettered = 0;
  degraded = 0;
  /** Batches that threw and will be fetched again. */
  retries = 0;
  /** Failed batches since the last one that went through: what the backoff grows on. */
  failuresInARow = 0;
  lastStoredAt: Date | null = null;

  /** Attempts per batch that failed for a reason not known to be transient, by `partition:first offset`. */
  private readonly attempts = new Map<string, number>();

  constructor(private readonly ports: WriterPorts) {}

  async handle(batch: IncomingBatch): Promise<void> {
    if (batch.messages.length === 0) return;
    try {
      await this.process(batch);
      this.failuresInARow = 0;
    } catch (err) {
      this.retries += 1;
      this.failuresInARow += 1;
      throw err;
    }
  }

  private async process(batch: IncomingBatch): Promise<void> {
    const keyed: KeyedRecord[] = [];
    const letters: DeadLetter[] = [];
    const { partition } = batch;
    for (const message of batch.messages) {
      const record = message.value === null ? null : decodeRecord(message.value);
      const id = message.headers[KAFKA_HEADER.eventId];
      if (record === null) letters.push({ message, partition, reason: DEAD_LETTER_REASON.undecodable });
      else if (id === undefined || !HEX_ID.test(id))
        letters.push({ message, partition, reason: DEAD_LETTER_REASON.noEventId });
      else keyed.push({ record, eventId: Buffer.from(id, "hex"), message });
    }

    const key = `${partition}:${batch.messages[0].offset}`;
    const { inserted, refused } = await this.storeOrSplit(keyed, key, partition);
    letters.push(...refused.map(({ letter }) => letter));
    const refusedKeys = new Set(refused.map((r) => r.keyed));
    const stored = keyed.filter((k) => !refusedKeys.has(k));

    // Before the commit: a dead letter the broker did not take must come back with its batch.
    if (letters.length > 0) await this.ports.deadLetter(letters);

    const last = batch.messages[batch.messages.length - 1];
    await this.ports.commit(partition, (BigInt(last.offset) + 1n).toString());
    this.attempts.delete(key);

    this.stored += inserted;
    this.duplicates += stored.length - inserted;
    this.deadLettered += letters.length;
    if (stored.length > 0) this.lastStoredAt = new Date();
    for (const { record } of stored) {
      if (record.degraded) this.degraded += 1;
      this.ports.emit(record);
    }
  }

  /** The whole batch in one INSERT; past the attempts, one record at a time to find the one at fault. */
  private async storeOrSplit(keyed: KeyedRecord[], key: string, partition: number) {
    const refused: { keyed: KeyedRecord; letter: DeadLetter }[] = [];
    if (keyed.length === 0) return { inserted: 0, refused };
    try {
      return { inserted: await this.ports.store(keyed), refused };
    } catch (err) {
      if (isTransientError(err)) throw err;
      const attempts = (this.attempts.get(key) ?? 0) + 1;
      this.attempts.set(key, attempts);
      if (attempts < MAX_BATCH_ATTEMPTS) throw err;
    }

    let inserted = 0;
    let firstError: unknown = null;
    for (const one of keyed) {
      try {
        inserted += await this.ports.store([one]);
      } catch (err) {
        if (isTransientError(err)) throw err;
        firstError ??= err;
        const letter = {
          message: one.message,
          partition,
          reason: DEAD_LETTER_REASON.unstorable,
          error: errorText(err),
        };
        refused.push({ keyed: one, letter });
      }
    }
    if (keyed.length > 1 && refused.length === keyed.length) throw firstError;
    return { inserted, refused };
  }
}
