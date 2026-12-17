import { PrismaService } from "@db/prisma.service";
import { IngestModule } from "@ingest/ingest.module";
import { KAFKA_PRODUCER } from "@ingest/ingest-factory";
import { LogsModule } from "@logs/logs.module";
import { Module } from "@nestjs/common";
import { EVENTS_PER_MINUTE, GrouperService } from "./grouper.service";
import { GrouperConsumerService } from "./grouper-consumer.service";
import { IssuesController } from "./issues.controller";
import { IssuesService } from "./issues.service";
import { RebuildController } from "./rebuild.controller";

import type { KafkaProducer } from "@kafka/kafka-producer";

/**
 * Grouped errors (IKN-9), and the routes that serve them (IKN-14).
 *
 * `PrismaModule` is global, so the provider simply injects `PrismaService`. Nothing is imported
 * from `IngestModule` and nothing subscribes to `LogBus`: the grouper reads committed rows on its
 * own interval rather than riding the ingest path, which is what lets it rejoin a multi-line
 * stack that only exists as several rows — and what keeps a failure here out of the collector.
 *
 * Built by a factory for the same reason `MaintenanceService` and `IngestService` are: its second
 * parameter is a plain number, not an injectable, and Nest would try to resolve `Number`.
 *
 * The routes take nothing from the grouper and the grouper takes nothing from them: one writes
 * the tables on an interval, the other reads them on request. They share a module because they
 * share a subject, not a dependency.
 *
 * `ScheduleModule` is not needed. This owns a latched `setInterval`, the shape `ScrapeService`
 * and `IngestService` use — the cron in `MaintenanceModule` is for work that must happen at a
 * wall-clock time, and this is work that must happen often.
 */
@Module({
  // For `LogsService` alone, which `GET /api/issues/for-log/:id` reads the target line through —
  // the one place these two subjects touch, and it reads through the log module's own service
  // rather than writing a second bounded point read of `log_entry`.
  //
  // `IngestModule` for the Kafka producer (IKN-118): with it, `iknos-grouper` groups what goes
  // through the topic and the table pass keeps the rows written without an `event_id`.
  imports: [LogsModule, IngestModule],
  controllers: [IssuesController, RebuildController],
  providers: [
    IssuesService,
    {
      provide: GrouperService,
      useFactory: (prisma: PrismaService, producer: KafkaProducer | null) =>
        new GrouperService(prisma, EVENTS_PER_MINUTE, producer !== null),
      inject: [PrismaService, KAFKA_PRODUCER],
    },
    GrouperConsumerService,
  ],
  exports: [GrouperService, IssuesService],
})
export class IssuesModule {}
