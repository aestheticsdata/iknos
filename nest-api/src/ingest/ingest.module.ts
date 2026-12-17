import { AuthModule } from "@auth/auth.module";
import { PrismaService } from "@db/prisma.service";
import { KafkaLagService } from "@kafka/kafka-lag.service";
import { SelfMetricsController } from "@kafka/self-metrics.controller";
import { WriterConsumerService } from "@kafka/writer-consumer.service";
import { Module } from "@nestjs/common";
import { LogBus } from "@stream/log-bus";
import { LogRelaySubscriber } from "@stream/log-relay";
import { HttpIngestController } from "./http-ingest.controller";
import { HttpIngestService } from "./http-ingest.service";
import { IngestService } from "./ingest.service";
import { buildIngestService, buildKafkaProducer, KAFKA_PRODUCER } from "./ingest-factory";

import type { KafkaProducer } from "@kafka/kafka-producer";

/**
 * The two ways a log line gets in, and the bus they both publish to.
 *
 * `IngestService` drives the tailer over its sources: PM2's files, which is everything with a
 * stdout, and since IKN-16 the nginx access logs the registry names, which is what nginx answered
 * without ever proxying. `HttpIngestController` accepts posted events, which exists for the
 * browser and nothing else: a page has no stdout, so a JavaScript error has no other route to
 * ks-b.
 *
 * Both mounted inside the API process — one PM2 entry, one Prisma pool, and a live tail that
 * never polls the database (see `LogBus`).
 *
 * `IngestService` is built by a factory rather than by class injection because it takes a list of
 * sources: the PM2 glob comes out of the validated environment, the way `main.ts` reads the port,
 * and the nginx source needs the Prisma client to find its files at all. Everything else about it
 * is ordinary DI.
 */
@Module({
  // For `RateLimitService`. The ingestion route is `@Public()`, so a ceiling is the only thing
  // between it and a page stuck in a render loop.
  imports: [AuthModule],
  controllers: [HttpIngestController, SelfMetricsController],
  providers: [
    LogBus,
    HttpIngestService,
    // The other hosts' collectors' lines, onto the same bus (IKN-122).
    LogRelaySubscriber,
    // IKN-116: `iknos.logs.v1` into `log_entry`, when IKNOS_INGEST_TRANSPORT=kafka. Idle otherwise.
    WriterConsumerService,
    // IKN-117: the writer's lag and the DLQ, read from the broker, for `/metrics` and the status route.
    KafkaLagService,
    { provide: KAFKA_PRODUCER, useFactory: buildKafkaProducer },
    {
      provide: IngestService,
      useFactory: (bus: LogBus, prisma: PrismaService, producer: KafkaProducer | null) =>
        buildIngestService(bus, prisma, producer),
      inject: [LogBus, PrismaService, KAFKA_PRODUCER],
    },
  ],
  exports: [LogBus, IngestService, KafkaLagService, KAFKA_PRODUCER],
})
export class IngestModule {}
