import { parseEnv } from "@config/env.validation";
import { PrismaService } from "@db/prisma.service";
import { Module } from "@nestjs/common";
import { mockMachineIo } from "./mock-machine";
import { defaultScrapeIo, ScrapeService } from "./scrape.service";

/**
 * The metrics half of the collector (IKN-8): scraping `/metrics`, probing `/health`, sampling
 * the machine and the PM2 process list — everything the log tailer does not see.
 *
 * Built by a factory for the same reason `IngestService` is: the IO bag is plain functions, not
 * providers, and handing it in whole is what lets the specs run the cycles without a socket,
 * a /proc or a pm2 binary.
 */
@Module({
  providers: [
    {
      provide: ScrapeService,
      useFactory: (prisma: PrismaService) => {
        const env = parseEnv({ ...process.env });
        // Dev only: the mock fleet's machine in place of the laptop's (see mock-machine.ts).
        const io = process.env.IKNOS_MOCK_MACHINE === "1" ? mockMachineIo(defaultScrapeIo()) : defaultScrapeIo();
        return new ScrapeService(prisma, io, {
          scrapeIntervalMs: env.scrapeIntervalMs,
          host: env.hostLabel,
        });
      },
      inject: [PrismaService],
    },
  ],
  exports: [ScrapeService],
})
export class ScrapeModule {}
