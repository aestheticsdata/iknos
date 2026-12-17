import { EVENT_ID_BYTES } from "./event-id";
import { decodeRecord } from "./record-codec";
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
 */
export class WriterLoop {
  /** Rows inserted. Read by the status route and, later, the lag card (IKN-117). */
  stored = 0;
  /** Records delivered again and absorbed by the unique key. */
  duplicates = 0;
  deadLettered = 0;
  degraded = 0;
  lastStoredAt: Date | null = null;

  constructor(private readonly ports: WriterPorts) {}

  async handle(batch: IncomingBatch): Promise<void> {
    if (batch.messages.length === 0) return;

    const keyed: KeyedRecord[] = [];
    const letters: DeadLetter[] = [];
    for (const message of batch.messages) {
      const record = message.value === null ? null : decodeRecord(message.value);
      const id = message.headers[KAFKA_HEADER.eventId];
      if (record === null) letters.push({ message, reason: DEAD_LETTER_REASON.undecodable });
      else if (id === undefined || !HEX_ID.test(id)) letters.push({ message, reason: DEAD_LETTER_REASON.noEventId });
      else keyed.push({ record, eventId: Buffer.from(id, "hex") });
    }

    if (letters.length > 0) await this.ports.deadLetter(letters);
    const inserted = keyed.length > 0 ? await this.ports.store(keyed) : 0;

    const last = batch.messages[batch.messages.length - 1];
    await this.ports.commit(batch.partition, (BigInt(last.offset) + 1n).toString());

    this.stored += inserted;
    this.duplicates += keyed.length - inserted;
    this.deadLettered += letters.length;
    if (keyed.length > 0) this.lastStoredAt = new Date();
    for (const { record } of keyed) {
      if (record.degraded) this.degraded += 1;
      this.ports.emit(record);
    }
  }
}
