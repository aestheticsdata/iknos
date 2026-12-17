import { PrismaService } from "@db/prisma.service";
import { Module } from "@nestjs/common";
import { LogRelayPublisher } from "@stream/log-relay";
import { IngestService } from "./ingest.service";
import { buildIngestService, buildKafkaProducer, KAFKA_PRODUCER } from "./ingest-factory";

import type { KafkaProducer } from "@kafka/kafka-producer";

/**
 * The ingest half of a collector host (IKN-122): the same tailer and writer as the central host's,
 * without the HTTP ingestion route, and with its committed lines published to the central live tail
 * through Redis instead of an in-process bus.
 */
@Module({
  providers: [
    LogRelayPublisher,
    { provide: KAFKA_PRODUCER, useFactory: buildKafkaProducer },
    {
      provide: IngestService,
      useFactory: (relay: LogRelayPublisher, prisma: PrismaService, producer: KafkaProducer | null) =>
        buildIngestService(relay, prisma, producer),
      inject: [LogRelayPublisher, PrismaService, KAFKA_PRODUCER],
    },
  ],
})
export class CollectorIngestModule {}
