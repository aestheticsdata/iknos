import { Injectable } from "@nestjs/common";
import { errorCode } from "./error-code";
import { ZeusClient } from "./zeus-client";
import { CRON_STATUS, ZEUS_ENDPOINT } from "./zeus-names";

import type { CronJob, CronOutcome } from "./interfaces/zeus-types";

/** Reports each run of a scheduled job to Zeus, once it has ended. The job never waits for the report. */
@Injectable()
export class CronRuns {
  constructor(private readonly zeus: ZeusClient) {}

  async run(job: CronJob, work: () => Promise<CronOutcome>): Promise<void> {
    const startedAt = new Date();
    const report = (outcome: CronOutcome) =>
      void this.zeus.send(ZEUS_ENDPOINT.cronRuns, {
        ...job,
        ...outcome,
        startedAt: startedAt.toISOString(),
        durationMs: Date.now() - +startedAt,
      });

    try {
      report(await work());
    } catch (error) {
      report({ status: CRON_STATUS.failed, summary: errorCode(error) });
      throw error;
    }
  }
}
