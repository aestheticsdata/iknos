import { describe, expect, it, vi } from "vitest";
import { BrokerUnavailableError, HttpIngestService } from "./http-ingest.service";

import type { PrismaService } from "@db/prisma.service";
import type { KafkaProducer } from "@kafka/kafka-producer";
import type { LogBus } from "@stream/log-bus";

const service = (send: KafkaProducer["send"]) => {
  const prisma = { $transaction: vi.fn() } as unknown as PrismaService;
  const bus = { emit: vi.fn() } as unknown as LogBus;
  const producer = { send: vi.fn(send) } as unknown as KafkaProducer;
  return { ingest: new HttpIngestService(prisma, bus, producer), prisma, bus, producer };
};

const event = (extra: Record<string, unknown> = {}) => ({ "log.level": "error", message: "boom", ...extra });

describe("HttpIngestService on the Kafka path (IKN-115)", () => {
  it("publishes instead of writing, and leaves the live tail to the writer consumer", async () => {
    const { ingest, prisma, bus, producer } = service(async () => {});
    const result = await ingest.ingest("landing-page", [event(), "not an event"], "1.2.3.4");

    expect(result).toEqual({ accepted: 1, rejected: 1 });
    expect(producer.send).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(bus.emit).not.toHaveBeenCalled();
  });

  it("gives a retried event with the same event.id the same id, dotted or nested", async () => {
    const { ingest, producer } = service(async () => {});
    await ingest.ingest("landing-page", [event({ "event.id": "e-1" }), event({ event: { id: "e-1" } })], null);

    const [messages] = vi.mocked(producer.send).mock.calls[0];
    expect(messages[0].headers["event-id"]).toBe(messages[1].headers["event-id"]);
  });

  it("turns a broker that does not ack into an error the controller answers with 503", async () => {
    const { ingest } = service(async () => {
      throw new Error("Message timed out");
    });
    await expect(ingest.ingest("landing-page", [event()], null)).rejects.toBeInstanceOf(BrokerUnavailableError);
  });
});
