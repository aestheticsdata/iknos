import { INGEST_SKIP_MARKER } from "@common/logger";
import { KafkaJS } from "@confluentinc/kafka-javascript";
import { KAFKA_TOPIC } from "./topics";

import type { KafkaTopic, MessageSender, OutgoingMessage, ProducerSettings } from "./interfaces/kafkaTypes";

/** How long librdkafka keeps trying one record before the send rejects: the publisher then retries. */
const MESSAGE_TIMEOUT_MS = 15_000;

/**
 * The client's own log lines, kept out of the ingestion loop. They go to stderr with the marker the
 * collector skips: a broker outage logged through the app logger would be tailed, published to the
 * broker that is down, fail, and log again. Warnings and errors only.
 */
const quiet = (namespace: string): KafkaJS.Logger => {
  const write = (level: string) => (message: string) =>
    process.stderr.write(`${INGEST_SKIP_MARKER} kafka ${level} ${namespace}: ${message}\n`);
  const logger: KafkaJS.Logger = {
    info: () => {},
    debug: () => {},
    warn: write("warn"),
    error: write("error"),
    namespace: (child: string) => quiet(`${namespace}.${child}`),
    setLogLevel: () => {},
  };
  return logger;
};

/**
 * The one producer of a process (IKN-115): idempotent, `acks=all`, to `iknos.logs.v1`.
 *
 * Connected on first use rather than at boot, so a broker that is down does not hold the boot, and
 * a failed connect is tried again on the next send instead of never.
 */
export class KafkaProducer implements MessageSender {
  private producer: KafkaJS.Producer | null = null;
  private connecting: Promise<KafkaJS.Producer> | null = null;

  constructor(private readonly settings: ProducerSettings) {}

  async send(messages: OutgoingMessage[]): Promise<void> {
    await this.sendTo(KAFKA_TOPIC.logs, messages);
  }

  /** Any topic of `KAFKA_TOPIC`: the writer consumer sends its dead letters through here (IKN-116). */
  async sendTo(topic: KafkaTopic, messages: OutgoingMessage[]): Promise<void> {
    if (messages.length === 0) return;
    const producer = await this.connected();
    await producer.send({ topic, messages });
  }

  /** A client of the same cluster, for the consumers of this process: same brokers, same quiet logs. */
  client(): KafkaJS.Kafka {
    return new KafkaJS.Kafka({
      kafkaJS: { brokers: this.settings.brokers, clientId: this.settings.clientId, logger: quiet("iknos") },
    });
  }

  async close(): Promise<void> {
    const producer = this.producer;
    this.producer = null;
    this.connecting = null;
    if (producer !== null) await producer.disconnect().catch(() => undefined);
  }

  private connected(): Promise<KafkaJS.Producer> {
    if (this.producer !== null) return Promise.resolve(this.producer);
    if (this.connecting === null) {
      const producer = this.client().producer({
        kafkaJS: { idempotent: true, acks: -1 },
        "message.timeout.ms": MESSAGE_TIMEOUT_MS,
      });
      this.connecting = producer.connect().then(
        () => {
          this.producer = producer;
          return producer;
        },
        (err: unknown) => {
          this.connecting = null;
          throw err;
        },
      );
    }
    return this.connecting;
  }
}
