import { INGEST_SKIP_MARKER, logger } from "@common/logger";
import { PrismaService } from "@db/prisma.service";
import { Prisma } from "@generated/prisma/client";
import { KAFKA_PRODUCER } from "@ingest/ingest-factory";
import { incoming } from "@kafka/incoming";
import { retryDelayMs } from "@kafka/retry";
import { KAFKA_GROUP, KAFKA_TOPIC } from "@kafka/topics";
import { Inject, Injectable } from "@nestjs/common";
import { EventCap } from "./event-cap";
import { EVENTS_PER_MINUTE } from "./grouper.service";
import { GrouperLoop } from "./grouper-loop";
import { foldExceptions } from "./issue-fold";
import { IssueStore } from "./issue-store";
import { HOLD_MS } from "./stream-coalesce";

import type { KafkaJS } from "@confluentinc/kafka-javascript";
import type { KafkaProducer } from "@kafka/kafka-producer";
import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type { Exception } from "./coalesce";
import type { IssueDb } from "./interfaces/issueTypes";

/** A transaction that counts a batch of exceptions may hold a few hundred upserts on a replay. */
const COUNT_TIMEOUT_MS = 30_000;

/** How long a rebuild waits for the broker to let go of the old group before it gives up. */
const GROUP_DELETE_ATTEMPTS = 10;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What `POST /internal/issues/rebuild` answers. */
type RebuildResult = { issues: number; events: number; startedAt: string };

/**
 * Consumer group `iknos-grouper`: `iknos.logs.v1` into `issue` and `issue_event` (IKN-118).
 *
 * Runs on the central host when `IKNOS_INGEST_TRANSPORT=kafka`, beside the writer consumer, each
 * with its own offsets: grouping no longer waits for MySQL to settle (`SETTLE_MS`), and it can be
 * replayed on its own. The logic is `GrouperLoop`; this is the client, the transaction around
 * `count`, the idle flush, and `rebuild`.
 */
@Injectable()
export class GrouperConsumerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private consumer: KafkaJS.Consumer | null = null;
  private flushTimer: NodeJS.Timeout | null = null;
  private rebuilding = false;
  private readonly store = new IssueStore(new EventCap(EVENTS_PER_MINUTE));
  readonly loop: GrouperLoop;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(KAFKA_PRODUCER) private readonly producer: KafkaProducer | null,
  ) {
    this.loop = new GrouperLoop({
      count: (exceptions) => this.count(exceptions),
      commit: async (partition, offset) => {
        await this.consumer?.commitOffsets([{ topic: KAFKA_TOPIC.logs, partition, offset }]);
      },
    });
  }

  get enabled(): boolean {
    return this.producer !== null;
  }

  onApplicationBootstrap(): void {
    if (this.producer === null) return;
    this.start();
    this.flushTimer = setInterval(() => {
      this.loop.flushIdle(Date.now()).catch((err: unknown) => {
        process.stderr.write(`${INGEST_SKIP_MARKER} grouper consumer: idle flush failed: ${String(err)}\n`);
      });
    }, HOLD_MS);
    this.flushTimer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.flushTimer !== null) clearInterval(this.flushTimer);
    this.flushTimer = null;
    await this.stop();
  }

  /**
   * Replay (IKN-118): empty `issue`, `issue_event` and `grouped_event`, forget the group's offsets,
   * and read the topic again from its first kept record — 72 hours at most, the topic's retention.
   * Triage is lost with the rows: an issue resolved or ignored before comes back unresolved.
   *
   * The group is deleted rather than its offsets reset: the broker refuses either while a member is
   * connected, so the consumer stops first, and a group that no longer exists starts from the
   * earliest offset (`fromBeginning`).
   */
  async rebuild(): Promise<RebuildResult> {
    if (this.producer === null) throw new Error("this host ingests on direct: there is no topic to replay");
    if (this.rebuilding) throw new Error("a rebuild is already running");
    this.rebuilding = true;
    try {
      await this.stop();
      await this.loop.reset();
      this.store.resetCap();

      const [{ issues }] = await this.prisma.$queryRaw<{ issues: bigint }[]>`SELECT COUNT(*) AS issues FROM issue`;
      const [{ events }] = await this.prisma.$queryRaw<
        { events: bigint }[]
      >`SELECT COUNT(*) AS events FROM issue_event`;
      await this.prisma.$executeRaw`TRUNCATE TABLE issue_event`;
      await this.prisma.$executeRaw`TRUNCATE TABLE grouped_event`;
      await this.prisma.$executeRaw`TRUNCATE TABLE issue`;

      await this.deleteGroup();
      this.start();
      return { issues: Number(issues), events: Number(events), startedAt: new Date().toISOString() };
    } finally {
      this.rebuilding = false;
    }
  }

  private start(): void {
    if (this.producer === null) return;
    const consumer = this.producer.client().consumer({
      kafkaJS: { groupId: KAFKA_GROUP.grouper, fromBeginning: true, autoCommit: false },
    });
    this.consumer = consumer;
    // Not awaited: a broker that is down must not hold the boot. The client retries.
    void (async () => {
      await consumer.connect();
      await consumer.subscribe({ topic: KAFKA_TOPIC.logs });
      await consumer.run({
        eachBatch: async ({ batch }) => {
          try {
            await this.loop.handle({ partition: batch.partition, messages: batch.messages.map(incoming) }, Date.now());
          } catch (err) {
            const delay = retryDelayMs(this.loop.failuresInARow);
            process.stderr.write(
              `${INGEST_SKIP_MARKER} grouper consumer: batch not grouped, retried in ${delay} ms: ${String(err)}\n`,
            );
            await sleep(delay);
            throw err;
          }
        },
      });
    })().catch((err: unknown) => logger.warn({ err }, "grouper consumer: not started"));
  }

  private async stop(): Promise<void> {
    const consumer = this.consumer;
    this.consumer = null;
    if (consumer !== null) await consumer.disconnect().catch(() => undefined);
  }

  private async deleteGroup(): Promise<void> {
    if (this.producer === null) return;
    const admin = this.producer.client().admin();
    await admin.connect();
    try {
      for (let attempt = 1; ; attempt += 1) {
        try {
          await admin.deleteGroups([KAFKA_GROUP.grouper]);
          return;
        } catch (err) {
          // Not there yet (never committed) is as good as deleted.
          if (/not.?found|does not exist|GROUP_ID_NOT_FOUND/i.test(String(err))) return;
          if (attempt >= GROUP_DELETE_ATTEMPTS) throw err;
          await sleep(1_000);
        }
      }
    } finally {
      await admin.disconnect().catch(() => undefined);
    }
  }

  /**
   * The ids not counted yet, their dedup rows and their issues, in one transaction: a rollback
   * leaves the ids uncounted too, so the redelivered batch counts them then.
   */
  private async count(exceptions: Exception[]): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        const fresh = await this.uncounted(tx, exceptions);
        if (fresh.length === 0) return 0;
        await tx.groupedEvent.createMany({
          data: fresh.map((e) => ({ eventId: new Uint8Array(e.head.eventId as Buffer), ts: e.head.ts })),
        });
        await this.store.writeAll(tx, foldExceptions(fresh));
        return fresh.length;
      },
      { timeout: COUNT_TIMEOUT_MS },
    );
  }

  /** `exceptions` minus those whose `(event_id, ts)` is in `grouped_event`, and minus repeats among them. */
  private async uncounted(tx: IssueDb, exceptions: Exception[]): Promise<Exception[]> {
    const keyOf = (id: Buffer | Uint8Array, ts: Date) => `${Buffer.from(id).toString("hex")}|${ts.getTime()}`;
    // `event_id IN (…)`, with `ts` compared here: a row-constructor `(event_id, ts) IN ((…), (…))`
    // matches nothing through the MariaDB driver once there is more than one pair (found in the
    // IKN-118 proof), and the primary key's `event_id` prefix serves this lookup either way.
    const ids = exceptions.map((e) => e.head.eventId as Buffer);
    const seen = await tx.$queryRaw<{ event_id: Uint8Array; ts: Date }[]>`
      SELECT event_id, ts FROM grouped_event WHERE event_id IN (${Prisma.join(ids)})`;
    const counted = new Set(seen.map((row) => keyOf(row.event_id, row.ts)));

    const fresh: Exception[] = [];
    for (const e of exceptions) {
      const key = keyOf(e.head.eventId as Buffer, e.head.ts);
      if (counted.has(key)) continue;
      counted.add(key);
      fresh.push(e);
    }
    return fresh;
  }
}
