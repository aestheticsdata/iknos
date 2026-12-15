import { PrismaService } from "@db/prisma.service";
import { Module } from "@nestjs/common";
import { LogRelayPublisher } from "@stream/log-relay";
import { IngestService } from "./ingest.service";
import { buildIngestService } from "./ingest-factory";

/**
 * The ingest half of a collector host (IKN-122): the same tailer and writer as the central host's,
 * without the HTTP ingestion route, and with its committed lines published to the central live tail
 * through Redis instead of an in-process bus.
 */
@Module({
  providers: [
    LogRelayPublisher,
    {
      provide: IngestService,
      useFactory: (relay: LogRelayPublisher, prisma: PrismaService) => buildIngestService(relay, prisma),
      inject: [LogRelayPublisher, PrismaService],
    },
  ],
})
export class CollectorIngestModule {}
