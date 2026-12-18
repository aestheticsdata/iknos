import { INGEST_HEALTH } from "@lib/interfaces/ingestKafkaTypes";

import type { IngestHealth, IngestKafka } from "@lib/interfaces/ingestKafkaTypes";

/** The consumer group that writes to MySQL, as `nest-api/src/kafka/topics.ts` names it. */
export const WRITER_GROUP = "iknos-writer";

/** A broker reading older than this is a broker that stopped answering: the API reads every 15 s. */
export const KAFKA_STALE_MS = 60_000;

/**
 * The ingest page's verdict (IKN-144). Down: no reading, or a stale one. Lagging: the writer's lag
 * has passed half the alert threshold — amber before the rule fires, as the sidebar badge is — or
 * anything sits in the dead-letter topic. Healthy otherwise.
 */
export function ingestHealth(data: IngestKafka, now: number): IngestHealth {
  if (data.readAt === null || now - Date.parse(data.readAt) > KAFKA_STALE_MS) return INGEST_HEALTH.down;
  if ((data.writerLag ?? 0) >= data.lagAlert / 2 || (data.deadLetters ?? 0) > 0) return INGEST_HEALTH.lagging;
  return INGEST_HEALTH.healthy;
}

/** The lag badge's tone: green under half the threshold, amber up to it, red past it. */
export function lagHealth(lag: number | null, alert: number): IngestHealth {
  if (lag === null) return INGEST_HEALTH.down;
  if (lag > alert) return INGEST_HEALTH.down;
  return lag >= alert / 2 ? INGEST_HEALTH.lagging : INGEST_HEALTH.healthy;
}

/** A total over the window as a per-second rate; null when the total is unknown. */
export const perSecond = (total: number | null, windowMs: number) =>
  total === null ? null : total / (windowMs / 1000);
