import { httpLoggerOptions, logger } from "@common/logger";
import { validate } from "@config/env.validation";
import { PrismaModule } from "@db/prisma.module";
import { CollectorIngestModule } from "@ingest/collector-ingest.module";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { RedisModule } from "@redis/redis.module";
import { ScrapeModule } from "@src/scrape/scrape.module";
import { LoggerModule } from "nestjs-pino";
import { HealthController } from "./health.controller";

/**
 * A collector host's Iknos (IKN-122, `IKNOS_ROLE=collector`): this machine's logs, metrics, probes
 * and samples, written into the central database, and `/health` for its deploy. No API, no
 * partitions, no alerts, no purges: those are the central process's, once for the whole fleet.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate, envFilePath: ".env" }),
    LoggerModule.forRoot({
      pinoHttp: { logger, ...httpLoggerOptions, autoLogging: { ignore: (req) => req.url === "/health" } },
    }),
    PrismaModule,
    RedisModule,
    CollectorIngestModule,
    ScrapeModule,
  ],
  controllers: [HealthController],
})
export class CollectorAppModule {}
