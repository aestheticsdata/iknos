import path from "node:path";
import { parseEnv } from "@config/env.validation";
import { INGEST_TRANSPORT } from "@config/transport";
import { KafkaProducer } from "@kafka/kafka-producer";
import { ContainerLogSpool } from "./container-log-spool";
import { IngestService } from "./ingest.service";
import { NginxSource } from "./nginx-source";
import { Pm2Source } from "./pm2-source";

import type { PrismaService } from "@db/prisma.service";
import type { RecordSink } from "./writer";

/**
 * This host's collector: PM2's files and the nginx files of the sites registered on this host,
 * stored under its `IKNOS_HOST_LABEL` (IKN-122). The same on the central host and on a collector;
 * only where committed lines go for the live tail differs.
 *
 * PM2 first, so on a tick where the database is unreachable the source that does not need it has
 * already run.
 */
export function buildIngestService(
  sink: RecordSink,
  prisma: PrismaService,
  producer: KafkaProducer | null,
): IngestService {
  const env = parseEnv({ ...process.env });
  const dir = env.containerLogDir;
  return new IngestService(
    {
      sources: [
        new Pm2Source(env.pm2LogGlob),
        ...(dir === null ? [] : [new Pm2Source(path.join(dir, "*.log"), "containers")]),
        new NginxSource(prisma, env.nginxSharedLog, env.hostLabel),
      ],
      host: env.hostLabel,
      producer,
      spool: dir === null ? null : new ContainerLogSpool({ dir }),
    },
    sink,
    prisma,
  );
}

/**
 * The Nest token of the process's one Kafka producer (IKN-115): `null` unless
 * `IKNOS_INGEST_TRANSPORT=kafka`. The tailer's chunks and the posted events share it.
 */
export const KAFKA_PRODUCER = Symbol("KAFKA_PRODUCER");

export function buildKafkaProducer(): KafkaProducer | null {
  const env = parseEnv({ ...process.env });
  if (env.ingestTransport !== INGEST_TRANSPORT.kafka) return null;
  return new KafkaProducer({ brokers: env.kafkaBrokers, clientId: `iknos-${env.hostLabel}` });
}
