import { describe, expect, it, vi } from "vitest";
import { fileEventId } from "./event-id";
import { encodeRecord } from "./record-codec";
import { DEAD_LETTER_REASON, KAFKA_HEADER } from "./topics";
import { WriterLoop } from "./writer-loop";

import type { LogRecord } from "@ingest/log-record";
import type { DeadLetter, IncomingBatch, KeyedRecord } from "./interfaces/kafkaTypes";

const record = (i: number): LogRecord => ({
  ts: new Date(Date.UTC(2026, 11, 17, 12, 0, 0, i)),
  service: "pfa-nest-api",
  level: 30,
  levelName: "info",
  logger: null,
  message: `line ${i}`,
  traceId: null,
  httpMethod: null,
  route: null,
  statusCode: null,
  durationMs: null,
  clientIp: null,
  userId: null,
  hostname: null,
  attrs: null,
});

const batch = (from: number, n: number): IncomingBatch => ({
  partition: 3,
  messages: Array.from({ length: n }, (_, k) => {
    const i = from + k;
    return {
      offset: String(100 + i),
      key: "pfa-nest-api",
      value: encodeRecord(record(i)),
      headers: {
        [KAFKA_HEADER.eventId]: fileEventId({ host: "ks-b", dev: 1n, inode: 2n, start: BigInt(i * 50) }).toString(
          "hex",
        ),
      },
    };
  }),
});

/** A `log_entry` that behaves like the real one: `(event_id, ts)` unique, INSERT IGNORE. */
const table = () => {
  const rows = new Map<string, KeyedRecord>();
  return {
    rows,
    store: vi.fn(async (records: KeyedRecord[]) => {
      let inserted = 0;
      for (const r of records) {
        const key = `${r.eventId.toString("hex")}|${r.record.ts.toISOString()}`;
        if (!rows.has(key)) {
          rows.set(key, r);
          inserted += 1;
        }
      }
      return inserted;
    }),
  };
};

const ports = (store = table().store) => ({
  store,
  commit: vi.fn(async () => {}),
  deadLetter: vi.fn(async (_: DeadLetter[]) => {}),
  emit: vi.fn((_: LogRecord) => {}),
});

describe("WriterLoop", () => {
  it("stores the same batch delivered twice once", async () => {
    const t = table();
    const loop = new WriterLoop(ports(t.store));
    await loop.handle(batch(0, 5));
    await loop.handle(batch(0, 5));
    expect(t.rows.size).toBe(5);
    expect(loop.stored).toBe(5);
    expect(loop.duplicates).toBe(5);
  });

  it("commits the next offset only after MySQL took the rows", async () => {
    const order: string[] = [];
    const p = ports();
    p.store.mockImplementation(async (records) => {
      order.push("mysql");
      return records.length;
    });
    p.commit.mockImplementation(async () => {
      order.push("commit");
    });
    await new WriterLoop(p).handle(batch(0, 3));
    expect(order).toEqual(["mysql", "commit"]);
    expect(p.commit).toHaveBeenCalledWith(3, "103");
  });

  it("leaves the Kafka offset where it was and emits nothing when the MySQL write fails", async () => {
    const p = ports();
    p.store.mockRejectedValue(new Error("ER_LOCK_WAIT_TIMEOUT"));
    const loop = new WriterLoop(p);
    await expect(loop.handle(batch(0, 3))).rejects.toThrow("ER_LOCK_WAIT_TIMEOUT");
    expect(p.commit).not.toHaveBeenCalled();
    expect(p.emit).not.toHaveBeenCalled();
    expect(loop.stored).toBe(0);
  });

  it("emits on the live tail only after the commit", async () => {
    const order: string[] = [];
    const p = ports();
    p.commit.mockImplementation(async () => {
      order.push("commit");
    });
    p.emit.mockImplementation(() => {
      order.push("emit");
    });
    await new WriterLoop(p).handle(batch(0, 2));
    expect(order).toEqual(["commit", "emit", "emit"]);
  });

  it("sends what it cannot store to the dead-letter topic and moves on", async () => {
    const t = table();
    const p = ports(t.store);
    const b = batch(0, 2);
    b.messages.push({ offset: "102", key: null, value: "{not json", headers: {} });
    b.messages.push({ offset: "103", key: null, value: encodeRecord(record(9)), headers: {} });
    await new WriterLoop(p).handle(b);

    expect(p.deadLetter).toHaveBeenCalledWith([
      expect.objectContaining({ reason: DEAD_LETTER_REASON.undecodable }),
      expect.objectContaining({ reason: DEAD_LETTER_REASON.noEventId }),
    ]);
    expect(t.rows.size).toBe(2);
    expect(p.commit).toHaveBeenCalledWith(3, "104");
  });

  it("does not commit past a record the dead-letter topic did not take", async () => {
    const p = ports();
    p.deadLetter.mockRejectedValue(new Error("broker down"));
    const b = batch(0, 1);
    b.messages.push({ offset: "101", key: null, value: "garbage", headers: {} });
    await expect(new WriterLoop(p).handle(b)).rejects.toThrow("broker down");
    expect(p.commit).not.toHaveBeenCalled();
  });
});
