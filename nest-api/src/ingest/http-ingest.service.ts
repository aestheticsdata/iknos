import { parseEnv } from "@config/env.validation";
import { PrismaService } from "@db/prisma.service";
import { httpMessage } from "@kafka/messages";
import { Inject, Injectable } from "@nestjs/common";
import { LogBus } from "@stream/log-bus";
import { KAFKA_PRODUCER } from "./ingest-factory";
import { parse } from "./parser";
import { persistBatch } from "./writer";

import type { KafkaProducer } from "@kafka/kafka-producer";
import type { LogRecord } from "./log-record";

/**
 * The second way a log line gets in: posted, rather than read off a file.
 *
 * It exists for the one thing tailing cannot do — a browser has no stdout, so a JavaScript error
 * on a page never reaches ks-b's disk. Every other source stays on the collector, and that is not
 * purism: a process that crashes does not POST its own stack trace, and the tailer catches the
 * crash, the OOM kill and the logs of libraries nobody controls.
 *
 * Posted events go through **the same parser** as tailed lines. The round trip through
 * `JSON.stringify` is deliberate waste: it costs microseconds on a handful of events and it
 * guarantees the two paths can never drift on what ECS means, which field is promoted to which
 * column, or how a malformed event degrades.
 */

/** Enough for a page's worth of errors in one flush, small enough that a batch stays a batch. */
export const MAX_EVENTS_PER_REQUEST = 100;

export type IngestResult = { accepted: number; rejected: number };

/**
 * A single event, converted or discarded. Never throws: one malformed entry in a batch must not
 * cost the caller the rest of it, which is the same rule the collector applies to a bad line.
 */
function toRecord(event: unknown, service: string): LogRecord | null {
  if (typeof event !== "object" || event === null || Array.isArray(event)) return null;

  try {
    // `"out"`, always. The stream only decides the fallback level for lines that carry none, and
    // a posted event that omits `log.level` is a note, not a crash — `err` would silently mark
    // every unlabelled browser event as an error.
    return parse(JSON.stringify(event), service, "out");
  } catch {
    return null;
  }
}

/**
 * The event's own ECS `event.id`, dotted or nested, when it sent one: what makes a retried POST the
 * same event on the Kafka path (ADR 0001 §5).
 */
function clientEventId(event: unknown): string | null {
  if (typeof event !== "object" || event === null) return null;
  const e = event as Record<string, unknown>;
  const nested = typeof e.event === "object" && e.event !== null ? (e.event as Record<string, unknown>).id : undefined;
  const id = e["event.id"] ?? nested;
  return typeof id === "string" && id !== "" ? id : null;
}

/** Thrown when the broker did not ack: the controller answers 503 with `Retry-After`. */
export class BrokerUnavailableError extends Error {}

@Injectable()
export class HttpIngestService {
  private readonly host: string;

  /** `producer` is `null` on the direct path (IKN-115). */
  constructor(
    private readonly prisma: PrismaService,
    private readonly bus: LogBus,
    @Inject(KAFKA_PRODUCER) private readonly producer: KafkaProducer | null,
  ) {
    this.host = parseEnv({ ...process.env }).hostLabel;
  }

  /**
   * Written straight through rather than queued on the `Writer`, and the difference is a
   * requirement rather than a shortcut.
   *
   * The collector may never lose a line, so it queues, retries and drops only under memory
   * pressure. A POST is the opposite: the caller is still on the phone, so a database failure
   * should reach it as an error it can retry — and a browser dropping one error report is a far
   * smaller loss than the API pretending it stored something it did not.
   */
  /**
   * `clientIp` fills `client.ip` for events that do not carry one — and only those.
   *
   * A browser cannot know its own address, so a posted event almost never has the field a tailed
   * line gets from pino-http. The poster's address as nginx saw it is the right value: the page
   * reporting the event is the page the user has open. An event that does carry `client.ip`
   * keeps it — a server-side relay forwarding someone else's logs knows better than we do.
   */
  async ingest(service: string, events: unknown[], clientIp: string | null = null): Promise<IngestResult> {
    const read = events
      .map((event) => ({ record: toRecord(event, service), clientId: clientEventId(event) }))
      .filter((e): e is { record: LogRecord; clientId: string | null } => e.record !== null)
      .map((e) => (e.record.clientIp === null ? { ...e, record: { ...e.record, clientIp } } : e));
    const records = read.map((e) => e.record);

    if (records.length > 0 && this.producer !== null) {
      // The Kafka path (IKN-115): "accepted" means acked by the broker, durable in the log, stored
      // a moment later by the writer consumer, which also feeds the live tail. Nothing is queued in
      // memory: a broker that does not ack is the caller's 503 to retry.
      try {
        await this.producer.send(read.map((e) => httpMessage(e.record, { host: this.host, clientId: e.clientId })));
      } catch (err) {
        throw new BrokerUnavailableError(String(err));
      }
    } else if (records.length > 0) {
      await persistBatch(this.prisma, records, []);
      // After the commit, never before — the live tail must not show a line a rollback then
      // un-writes. Same ordering the writer keeps.
      for (const record of records) this.bus.emit(record);
    }

    return { accepted: records.length, rejected: events.length - records.length };
  }

  /**
   * A sender may only write under a name the registry already knows, and only while it is
   * enabled.
   *
   * Without this the token alone would let anyone file lines as `iknos-api` — and lines that
   * claim to come from the monitoring itself are the ones an operator trusts most.
   */
  async isKnownService(name: string): Promise<boolean> {
    const service = await this.prisma.service.findUnique({ where: { name }, select: { enabled: true } });
    return service?.enabled === true;
  }
}
