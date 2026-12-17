import { INGEST_SKIP_MARKER, logger } from "@common/logger";
import { PrismaService } from "@db/prisma.service";
import { KAFKA_PRODUCER } from "@ingest/ingest-factory";
import { toRow } from "@ingest/log-row";
import { Inject, Injectable } from "@nestjs/common";
import { LogBus } from "@stream/log-bus";
import { retryDelayMs } from "./retry";
import { KAFKA_GROUP, KAFKA_HEADER, KAFKA_TOPIC } from "./topics";
import { WriterLoop } from "./writer-loop";

import type { KafkaJS } from "@confluentinc/kafka-javascript";
import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type { IncomingMessage, KeyedRecord } from "./interfaces/kafkaTypes";
import type { KafkaProducer } from "./kafka-producer";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A header as the client hands it over (Buffer, string, or a list of either), as one string. */
function headerText(value: unknown): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === null) return undefined;
  return Buffer.isBuffer(first) ? first.toString("utf8") : String(first);
}

function incoming(message: KafkaJS.KafkaMessage): IncomingMessage {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    const text = headerText(value);
    if (text !== undefined) headers[name] = text;
  }
  return {
    offset: message.offset,
    key: message.key === null || message.key === undefined ? null : message.key.toString(),
    value: message.value === null ? null : message.value.toString("utf8"),
    headers,
  };
}

/**
 * Consumer group `iknos-writer`: `iknos.logs.v1` into `log_entry` (IKN-116, ADR 0001 §6).
 *
 * Runs on the central host when `IKNOS_INGEST_TRANSPORT=kafka`, and does nothing otherwise. The
 * logic is `WriterLoop`, which has its own tests; this file is the client around it. Auto-commit is
 * off: the loop commits each partition's offset itself, after MySQL. A batch that throws (MySQL
 * down, the DLQ not acking) is fetched again from its first offset, after a backoff that doubles up
 * to thirty seconds (`retry.ts`).
 */
@Injectable()
export class WriterConsumerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private consumer: KafkaJS.Consumer | null = null;
  readonly loop: WriterLoop;

  constructor(
    private readonly prisma: PrismaService,
    bus: LogBus,
    @Inject(KAFKA_PRODUCER) private readonly producer: KafkaProducer | null,
  ) {
    this.loop = new WriterLoop({
      store: (records) => this.store(records),
      commit: async (partition, offset) => {
        await this.consumer?.commitOffsets([{ topic: KAFKA_TOPIC.logs, partition, offset }]);
      },
      deadLetter: async (letters) => {
        await this.producer?.sendTo(
          KAFKA_TOPIC.deadLetters,
          letters.map(({ message, partition, reason, error }) => ({
            key: message.key ?? "",
            value: message.value ?? "",
            headers: {
              ...message.headers,
              [KAFKA_HEADER.reason]: reason,
              [KAFKA_HEADER.sourcePartition]: String(partition),
              [KAFKA_HEADER.sourceOffset]: message.offset,
              ...(error === undefined ? {} : { [KAFKA_HEADER.error]: error }),
            },
          })),
        );
      },
      emit: (record) => bus.emit(record),
    });
  }

  onApplicationBootstrap(): void {
    if (this.producer === null) return;
    const consumer = this.producer.client().consumer({
      kafkaJS: { groupId: KAFKA_GROUP.writer, fromBeginning: true, autoCommit: false },
    });
    this.consumer = consumer;
    // Not awaited, like Redis: a broker that is down must not hold the boot. The client retries.
    void (async () => {
      await consumer.connect();
      await consumer.subscribe({ topic: KAFKA_TOPIC.logs });
      await consumer.run({
        eachBatch: async ({ batch }) => {
          try {
            await this.loop.handle({ partition: batch.partition, messages: batch.messages.map(incoming) });
          } catch (err) {
            // Capped exponential backoff (IKN-117): MySQL down must not become a hot loop, and its
            // return must be noticed within half a minute.
            const delay = retryDelayMs(this.loop.failuresInARow);
            process.stderr.write(
              `${INGEST_SKIP_MARKER} writer consumer: batch not stored, retried in ${delay} ms: ${String(err)}\n`,
            );
            await sleep(delay);
            throw err;
          }
        },
      });
    })().catch((err: unknown) => logger.warn({ err }, "writer consumer: not started"));
  }

  async onApplicationShutdown(): Promise<void> {
    const consumer = this.consumer;
    this.consumer = null;
    if (consumer !== null) await consumer.disconnect().catch(() => undefined);
  }

  /** INSERT IGNORE on `(event_id, ts)`: what a redelivery inserts is nothing. */
  private async store(records: KeyedRecord[]): Promise<number> {
    const { count } = await this.prisma.logEntry.createMany({
      data: records.map(({ record, eventId }) => ({ ...toRow(record), eventId: new Uint8Array(eventId) })),
      skipDuplicates: true,
    });
    return count;
  }
}
