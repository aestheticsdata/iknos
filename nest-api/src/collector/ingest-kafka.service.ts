import { KAFKA_WRITER_LAG_MESSAGES } from "@alerts/thresholds";
import { PrismaService } from "@db/prisma.service";
import { Prisma } from "@generated/prisma/client";
import { inPerSecond, kafkaHistory } from "@kafka/kafka-history";
import { KafkaLagService } from "@kafka/kafka-lag.service";
import { SELF_METRIC, SELF_SERVICE } from "@kafka/metrics-text";
import { KAFKA_RETENTION_HOURS, KAFKA_TOPIC } from "@kafka/topics";
import { Injectable } from "@nestjs/common";

import type { IngestKafka } from "@contracts/ingest-kafka";
import type { HistoryRow } from "@kafka/interfaces/kafkaHistoryTypes";

const WINDOW_MS = 24 * 3_600_000;
const STEP_MS = 5 * 60_000;
const RATE_SPAN_MS = 3_600_000;
/** Below the pool's patience, like every scan of `metric_sample` (see `SIGNALS_MAX_EXECUTION_MS`). */
const MAX_EXECUTION_MS = 5_000;
/**
 * Buckets counted from the epoch with `TIMESTAMPDIFF`, as every other chart query does: `UNIX_TIMESTAMP`
 * reads a DATETIME in the session's time zone, so on a MySQL that is not on UTC the whole day slid
 * by the offset and the newest hour came back empty.
 */
const EPOCH = new Date(0);

const HISTORY_NAMES = [
  SELF_METRIC.logsEndOffset,
  SELF_METRIC.writerCommitted,
  SELF_METRIC.writerLag,
  SELF_METRIC.stored,
  SELF_METRIC.duplicates,
  SELF_METRIC.deadLettered,
];

/**
 * The ingest page (IKN-144): what the broker says now, and 24 h of Iknos's own self-metrics in
 * 5-minute buckets. One indexed scan, `(service, name, labels_hash, ts)`, over ~2 900 samples per
 * metric: Iknos scrapes itself every 30 s.
 */
@Injectable()
export class IngestKafkaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lag: KafkaLagService,
  ) {}

  async read(now: Date): Promise<Omit<IngestKafka, "meta">> {
    // The newest whole bucket: the one still filling would draw its few minutes as a cliff to zero.
    const to = Math.floor(now.getTime() / STEP_MS) * STEP_MS;
    const from = to - WINDOW_MS;
    const empty = { transport: "direct" as const, readAt: null, brokers: null, writerLag: null, deadLetters: null };
    if (!this.lag.enabled) {
      return {
        ...empty,
        topics: [],
        groups: [],
        produced: null,
        consumed: null,
        stored: null,
        duplicates: null,
        deadLettered: null,
        series: [],
        stepMs: STEP_MS,
        lagAlert: KAFKA_WRITER_LAG_MESSAGES,
      };
    }

    const rows = await this.prisma.$queryRaw<{ bucket: bigint | number; name: string; value: number }[]>`
      SELECT /*+ MAX_EXECUTION_TIME(${Prisma.raw(String(MAX_EXECUTION_MS))}) */
        FLOOR(TIMESTAMPDIFF(SECOND, ${EPOCH}, ts) * 1000 / ${STEP_MS}) * ${STEP_MS} AS bucket, name, MAX(value) AS value
      FROM metric_sample
      WHERE service = ${SELF_SERVICE} AND name IN (${Prisma.join(HISTORY_NAMES)})
        AND ts >= ${new Date(from - STEP_MS)} AND ts < ${now}
      GROUP BY bucket, name`;
    const history = kafkaHistory(
      rows.map((row): HistoryRow => ({ bucket: Number(row.bucket), name: row.name, value: Number(row.value) })),
      { from, to, stepMs: STEP_MS },
    );

    const { snapshot } = this.lag;
    const detail = snapshot.detail;
    const logsRate = inPerSecond(history.series, RATE_SPAN_MS, STEP_MS);
    return {
      transport: "kafka",
      readAt: snapshot.readAt?.toISOString() ?? null,
      brokers: detail?.brokers ?? null,
      writerLag: snapshot.writerLag,
      deadLetters: snapshot.deadLetters,
      topics: (detail?.topics ?? []).map((topic) => ({
        name: topic.name,
        partitions: topic.partitions,
        kept: topic.kept,
        inPerSecond: topic.name === KAFKA_TOPIC.logs ? logsRate : null,
        retentionHours: KAFKA_RETENTION_HOURS,
        lag: topic.name === KAFKA_TOPIC.logs ? snapshot.writerLag : null,
      })),
      groups: detail?.groups ?? [],
      ...history,
      stepMs: STEP_MS,
      lagAlert: KAFKA_WRITER_LAG_MESSAGES,
    };
  }
}
