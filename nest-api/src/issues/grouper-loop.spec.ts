import { fileEventId } from "@kafka/event-id";
import { encodeRecord } from "@kafka/record-codec";
import { KAFKA_HEADER } from "@kafka/topics";
import { describe, expect, it, vi } from "vitest";
import { GrouperLoop } from "./grouper-loop";
import { HOLD_MS } from "./stream-coalesce";

import type { LogRecord } from "@ingest/log-record";
import type { IncomingBatch, IncomingMessage } from "@kafka/interfaces/kafkaTypes";
import type { Exception } from "./coalesce";

const T = Date.UTC(2026, 11, 17, 12, 0, 0);

const record = (message: string, ms: number, level = 50): LogRecord => ({
  ts: new Date(T + ms),
  service: "pfa-nest-api",
  level,
  levelName: level >= 50 ? "error" : "info",
  logger: null,
  message,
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

/** One message at `offset`, its id made of the line's position, as the collector makes it. */
const msg = (offset: number, r: LogRecord, start = offset): IncomingMessage => ({
  offset: String(offset),
  key: r.service,
  value: encodeRecord(r),
  headers: {
    [KAFKA_HEADER.eventId]: fileEventId({ host: "ks-b", dev: 1n, inode: 2n, start: BigInt(start) }).toString("hex"),
  },
});

const batch = (...messages: IncomingMessage[]): IncomingBatch => ({ partition: 2, messages });

/** `grouped_event` + `issue`, in memory: an id counted once is never counted again. */
const db = () => {
  const ids = new Set<string>();
  const counted: Exception[] = [];
  return {
    counted,
    count: vi.fn(async (exceptions: Exception[]) => {
      let fresh = 0;
      for (const e of exceptions) {
        const key = `${e.head.eventId?.toString("hex")}|${e.head.ts.toISOString()}`;
        if (ids.has(key)) continue;
        ids.add(key);
        counted.push(e);
        fresh += 1;
      }
      return fresh;
    }),
    commit: vi.fn(async (_partition: number, _offset: string) => {}),
  };
};

const STACK = "TypeError: cannot read 'siret' of undefined\n    at load (/app/dist/siret.js:12:5)";

describe("GrouperLoop", () => {
  it("counts the same error delivered twice once", async () => {
    const d = db();
    const loop = new GrouperLoop(d);
    const b = batch(msg(10, record(STACK, 0)), msg(11, record("info line", 5, 30)));
    await loop.handle(b, T);
    await loop.flushIdle(T + HOLD_MS);
    // Redelivered after a crash before the commit, and re-published by the producer at a new offset.
    await loop.handle(b, T + HOLD_MS);
    await loop.handle(batch(msg(40, record(STACK, 0), 10)), T + HOLD_MS);
    await loop.flushIdle(T + 2 * HOLD_MS);
    expect(d.counted).toHaveLength(1);
    expect(loop.counted).toBe(1);
    expect(loop.duplicates).toBe(2);
  });

  it("still coalesces a multi-line exception split across two polls", async () => {
    const d = db();
    const loop = new GrouperLoop(d);
    await loop.handle(
      batch(msg(1, record("TypeError: x is undefined", 0)), msg(2, record("    at a (/app/a.js:1:1)", 0))),
      T,
    );
    expect(d.counted).toHaveLength(0);
    await loop.handle(
      batch(msg(3, record("    at b (/app/b.js:2:2)", 2)), msg(4, record("RangeError: next", 400))),
      T + 10,
    );
    expect(d.counted).toHaveLength(1);
    expect(d.counted[0].frames).toEqual(["    at a (/app/a.js:1:1)", "    at b (/app/b.js:2:2)"]);
  });

  it("never commits past an exception it is still holding", async () => {
    const d = db();
    const loop = new GrouperLoop(d);
    await loop.handle(batch(msg(7, record("Error: held", 0)), msg(8, record("info", 1, 30))), T);
    expect(d.commit).toHaveBeenLastCalledWith(2, "7");
    await loop.flushIdle(T + HOLD_MS);
    expect(d.counted).toHaveLength(1);
    expect(d.commit).toHaveBeenLastCalledWith(2, "9");
  });

  it("does not commit when MySQL is unreachable, and keeps what it held", async () => {
    const d = db();
    const loop = new GrouperLoop(d);
    await loop.handle(batch(msg(1, record("Error: first", 0))), T);
    d.count.mockRejectedValueOnce(Object.assign(new Error("Can't reach database server"), { code: "P1001" }));
    d.commit.mockClear();
    await expect(loop.handle(batch(msg(2, record("Error: second", 10))), T + 5)).rejects.toThrow();
    expect(d.commit).not.toHaveBeenCalled();
    await loop.handle(batch(msg(2, record("Error: second", 10))), T + 6);
    expect(d.counted.map((e) => e.head.message)).toEqual(["Error: first"]);
  });

  it("gives up a batch's counts after the attempts rather than stopping every app's grouping", async () => {
    const d = db();
    const loop = new GrouperLoop(d);
    d.count.mockRejectedValue(new Error("Data too long for column 'culprit'"));
    const b = batch(msg(1, record("Error: a", 0)), msg(2, record("Error: b", 10)));
    await expect(loop.handle(b, T)).rejects.toThrow();
    await expect(loop.handle(b, T)).rejects.toThrow();
    await loop.handle(b, T);
    expect(loop.skipped).toBe(1);
    expect(d.commit).toHaveBeenLastCalledWith(2, "2");
  });
});
