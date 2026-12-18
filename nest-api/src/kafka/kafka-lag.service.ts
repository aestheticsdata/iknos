import { KafkaJS as Kafka } from "@confluentinc/kafka-javascript";
import { KAFKA_PRODUCER } from "@ingest/ingest-factory";
import { Inject, Injectable } from "@nestjs/common";
import { committedTotal, endOffset, groupLag, groupStateWord, keptMessages } from "./lag";
import { KAFKA_GROUP, KAFKA_TOPIC } from "./topics";

import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type {
  CommittedOffset,
  GroupDetail,
  KafkaGroup,
  KafkaTopic,
  LagSnapshot,
  PartitionWatermark,
} from "./interfaces/kafkaTypes";
import type { KafkaProducer } from "./kafka-producer";

/** Fifteen seconds: half a scrape interval, so every scrape of `/metrics` reads a fresh figure. */
const READ_EVERY_MS = 15_000;
/** One admin call that takes longer is a broker not answering: the snapshot goes back to `null`. */
const ADMIN_TIMEOUT_MS = 5_000;

const EMPTY_SNAPSHOT: LagSnapshot = {
  writerLag: null,
  grouperLag: null,
  deadLetters: null,
  logsEndOffset: null,
  writerCommitted: null,
  detail: null,
  readAt: null,
};

/** `ConsumerGroupStates` by number, for its word. */
const GROUP_STATE: Record<number, string> = Object.fromEntries(
  Object.entries(Kafka.ConsumerGroupStates ?? {})
    .filter(([, value]) => typeof value === "number")
    .map(([name, value]) => [value as number, name]),
);

/**
 * The pipeline as the broker sees it (IKN-117): the writer group's lag and what the dead-letter
 * topic holds, read in the background and kept in memory.
 *
 * **Read from the broker, not from the writer's memory.** That is what makes the lag trustworthy at
 * the moment it matters: with MySQL down the writer stores nothing and commits nothing, while the
 * producers keep publishing, so the figure climbs on its own and falls back once MySQL returns. It is
 * the `ingest_lag` rule `rules/index.ts` had to leave out because the writer's own lag freezes in
 * exactly that outage.
 *
 * Nothing on `direct`: no producer, no broker to ask.
 */
@Injectable()
export class KafkaLagService implements OnApplicationBootstrap, OnApplicationShutdown {
  private admin: Kafka.Admin | null = null;
  private timer: NodeJS.Timeout | null = null;
  private reading = false;
  /** The client refuses a second `connect()`: one connection, made again only after it failed. */
  private connection: Promise<void> | null = null;
  snapshot: LagSnapshot = EMPTY_SNAPSHOT;

  constructor(@Inject(KAFKA_PRODUCER) private readonly producer: KafkaProducer | null) {}

  get enabled(): boolean {
    return this.producer !== null;
  }

  onApplicationBootstrap(): void {
    if (this.producer === null) return;
    this.admin = this.producer.client().admin();
    void this.read();
    this.timer = setInterval(() => void this.read(), READ_EVERY_MS);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const admin = this.admin;
    this.admin = null;
    if (admin !== null) await admin.disconnect().catch(() => undefined);
  }

  private async read(): Promise<void> {
    const admin = this.admin;
    if (admin === null || this.reading) return;
    this.reading = true;
    try {
      this.connection ??= admin.connect();
      await this.connection;
      const logs = await this.watermarks(admin, KAFKA_TOPIC.logs);
      const writerOffsets = await this.committed(admin, KAFKA_GROUP.writer);
      const grouperOffsets = await this.committed(admin, KAFKA_GROUP.grouper);
      const writerLag = groupLag(logs, writerOffsets);
      const grouperLag = groupLag(logs, grouperOffsets);
      const dlq = await this.watermarks(admin, KAFKA_TOPIC.deadLetters);
      const lagOf: Record<KafkaGroup, number> = { [KAFKA_GROUP.writer]: writerLag, [KAFKA_GROUP.grouper]: grouperLag };
      const [brokers, groups] = await Promise.all([this.brokers(admin), this.groups(admin, lagOf)]);
      this.snapshot = {
        writerLag,
        grouperLag,
        deadLetters: keptMessages(dlq),
        logsEndOffset: endOffset(logs),
        writerCommitted: committedTotal(writerOffsets),
        detail: {
          brokers,
          topics: [
            { name: KAFKA_TOPIC.logs, partitions: logs.length, kept: keptMessages(logs), endOffset: endOffset(logs) },
            {
              name: KAFKA_TOPIC.deadLetters,
              partitions: dlq.length,
              kept: keptMessages(dlq),
              endOffset: endOffset(dlq),
            },
          ],
          groups,
        },
        readAt: new Date(),
      };
    } catch {
      this.connection = null;
      // A broker that does not answer has no lag to report, and certainly not the last one read.
      // The client logs the failure itself, on stderr and out of the ingestion loop.
      this.snapshot = { ...EMPTY_SNAPSHOT, readAt: this.snapshot.readAt };
    } finally {
      this.reading = false;
    }
  }

  /** A group's committed offsets on the log topic; a partition it never committed on is `null`. */
  /** The brokers that lead or replicate a partition of the logs topics: the ones Iknos depends on. */
  private async brokers(admin: Kafka.Admin): Promise<number> {
    const topics = await admin.fetchTopicMetadata({
      topics: [KAFKA_TOPIC.logs, KAFKA_TOPIC.deadLetters],
      timeout: ADMIN_TIMEOUT_MS,
    });
    return new Set(topics.flatMap((topic) => topic.partitions.flatMap((p) => [p.leader, ...(p.replicas ?? [])]))).size;
  }

  private async groups(admin: Kafka.Admin, lagOf: Record<KafkaGroup, number>): Promise<GroupDetail[]> {
    const ids = Object.values(KAFKA_GROUP);
    const { groups } = await admin.describeGroups(ids, { timeout: ADMIN_TIMEOUT_MS });
    return ids.map((groupId) => {
      const group = groups.find((one) => one.groupId === groupId);
      return {
        groupId,
        members: group?.members.length ?? 0,
        state: group === undefined ? "unknown" : groupStateWord(group.state, GROUP_STATE),
        lag: lagOf[groupId] ?? null,
      };
    });
  }

  private async committed(admin: Kafka.Admin, groupId: KafkaGroup): Promise<CommittedOffset[]> {
    const [group] = await admin.fetchOffsets({ groupId, topics: [KAFKA_TOPIC.logs], timeout: ADMIN_TIMEOUT_MS });
    return (group?.partitions ?? []).map(({ partition, offset }) => ({
      partition,
      offset: BigInt(offset) < 0n ? null : BigInt(offset),
    }));
  }

  private async watermarks(admin: Kafka.Admin, topic: KafkaTopic): Promise<PartitionWatermark[]> {
    const offsets = await admin.fetchTopicOffsets(topic, {
      timeout: ADMIN_TIMEOUT_MS,
      isolationLevel: Kafka.IsolationLevel.READ_UNCOMMITTED,
    });
    return offsets.map(({ partition, low, high }) => ({ partition, low: BigInt(low), high: BigInt(high) }));
  }
}
