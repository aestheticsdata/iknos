import { parseEnv } from "@config/env.validation";
import { Module } from "@nestjs/common";
import { CronRuns } from "./cron-runs";
import { ExternalCalls } from "./external-calls";
import { ZeusClient } from "./zeus-client";

/**
 * What the API tells Zeus, the fleet's console (IKN-157): its scheduled runs and its calls to outside
 * services. Imported by the modules that have some; a collector (IKN-122) has neither.
 */
@Module({
  providers: [
    { provide: ZeusClient, useFactory: () => new ZeusClient(parseEnv({ ...process.env })) },
    CronRuns,
    ExternalCalls,
  ],
  exports: [CronRuns, ExternalCalls],
})
export class ZeusModule {}
