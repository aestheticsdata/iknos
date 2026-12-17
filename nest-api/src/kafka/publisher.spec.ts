import { describe, expect, it, vi } from "vitest";
import { fileEventId } from "./event-id";
import { KafkaPublisher, MAX_UNACKED_RECORDS } from "./publisher";
import { KAFKA_HEADER } from "./topics";

import type { LogRecord } from "@ingest/log-record";
import type { Chunk, OffsetRow } from "@ingest/writer";
import type { OutgoingMessage } from "./interfaces/kafkaTypes";

const record = (message: string, service = "pfa-nest-api"): LogRecord => ({
  ts: new Date("2026-12-17T11:00:00Z"),
  service,
  level: 30,
  levelName: "info",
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

const chunk = (n: number, byteOffset: bigint, filePath = "/logs/a.log"): Chunk => ({
  records: Array.from({ length: n }, (_, i) => record(`line ${i}`)),
  offset: { filePath, dev: 2049n, inode: 77n, byteOffset },
  bytes: n * 10,
  starts: Array.from({ length: n }, (_, i) => byteOffset - BigInt((n - i) * 10)),
  source: "pm2",
});

const ports = (send: (m: OutgoingMessage[]) => Promise<void>) => {
  const saved: OffsetRow[][] = [];
  return {
    saved,
    ports: {
      host: "ks-b",
      sender: { send: vi.fn(send) },
      persistOffsets: vi.fn(async (offsets: OffsetRow[]) => {
        saved.push(offsets);
      }),
    },
  };
};

describe("KafkaPublisher", () => {
  it("writes the file offset only after the broker acked", async () => {
    const order: string[] = [];
    const p = new KafkaPublisher({
      host: "ks-b",
      sender: {
        send: async () => {
          order.push("ack");
        },
      },
      persistOffsets: async () => {
        order.push("offset");
      },
    });
    p.submit(chunk(3, 300n));
    await p.flush();
    expect(order).toEqual(["ack", "offset"]);
    expect(p.written).toBe(3);
    expect(p.queuedRecords).toBe(0);
  });

  it("does not persist the offset when the produce fails, and keeps the chunk for the next tick", async () => {
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    let fail = true;
    const { ports: pp, saved } = ports(async () => {
      if (fail) throw new Error("Message timed out");
    });
    const p = new KafkaPublisher(pp);
    p.submit(chunk(2, 200n));

    await p.flush();
    expect(saved).toEqual([]);
    expect(p.queuedRecords).toBe(2);
    expect(p.written).toBe(0);

    fail = false;
    await p.flush();
    expect(saved).toEqual([[expect.objectContaining({ byteOffset: 200n })]]);
    expect(p.queuedRecords).toBe(0);
    stderr.mockRestore();
  });

  it("keys by service and carries the event id, host and source of each line", async () => {
    const { ports: pp } = ports(async () => {});
    const p = new KafkaPublisher(pp);
    const c = chunk(2, 500n);
    p.submit(c);
    await p.flush();

    const [messages] = pp.sender.send.mock.calls[0];
    expect(messages).toHaveLength(2);
    expect(messages[0].key).toBe("pfa-nest-api");
    expect(messages[1].headers).toEqual({
      [KAFKA_HEADER.eventId]: fileEventId({ host: "ks-b", dev: 2049n, inode: 77n, start: c.starts[1] }).toString("hex"),
      [KAFKA_HEADER.host]: "ks-b",
      [KAFKA_HEADER.source]: "pm2",
    });
  });

  it("pauses the tailer instead of dropping once the broker falls behind", () => {
    const { ports: pp } = ports(async () => {});
    const p = new KafkaPublisher(pp);
    p.submit(chunk(MAX_UNACKED_RECORDS - 1, 10n));
    expect(p.hasRoom()).toBe(true);
    p.submit(chunk(5, 20n));
    expect(p.hasRoom()).toBe(false);
    expect(p.dropped).toBe(0);
    expect(p.queuedRecords).toBe(MAX_UNACKED_RECORDS + 4);
  });

  it("keeps publishing while offsets cannot be written, and writes the newest one once MySQL is back", async () => {
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    let down = true;
    const saved: OffsetRow[][] = [];
    const sent = vi.fn(async () => {});
    const p = new KafkaPublisher({
      host: "ks-b",
      sender: { send: sent },
      persistOffsets: async (offsets) => {
        if (down) throw new Error("ECONNREFUSED");
        saved.push(offsets);
      },
    });

    p.submit(chunk(1, 100n));
    await p.flush();
    p.submit(chunk(1, 200n));
    await p.flush();
    expect(sent).toHaveBeenCalledTimes(2);
    expect(saved).toEqual([]);

    down = false;
    await p.flush();
    expect(saved).toEqual([[expect.objectContaining({ byteOffset: 200n })]]);
    stderr.mockRestore();
  });

  it("never runs two sends at once", async () => {
    let release: () => void = () => {};
    const { ports: pp } = ports(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const p = new KafkaPublisher(pp);
    p.submit(chunk(1, 10n));
    const first = p.flush();
    p.submit(chunk(1, 20n));
    await p.flush();
    expect(pp.sender.send).toHaveBeenCalledTimes(1);
    release();
    await first;
  });
});
