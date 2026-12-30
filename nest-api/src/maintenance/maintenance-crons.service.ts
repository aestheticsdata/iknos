import { Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { CronRuns } from "@src/zeus/cron-runs";
import { ContentPurgeService } from "./content-purge.service";
import { contentPurgeOutcome, partitionsOutcome, rollupOutcome } from "./cron-outcomes";
import { MaintenanceService } from "./maintenance.service";
import { RollupService } from "./rollup.service";

import type { CronJob } from "@src/zeus/interfaces/zeus-types";

/**
 * Every cron of the API: the name Zeus lists it under, and when it fires. No time zone is pinned:
 * they fire in the server's.
 */
export const MAINTENANCE_CRON = {
  // Kept in step with `PURGE_AT`, which is what the storage panel tells the reader (IKN-24).
  partitions: { cron: "partition-maintenance", schedule: "0 3 * * *" },
  // `:07`, the minute the storage panel announces (`hourly rollup +00:07`).
  rollup: { cron: "metric-rollup", schedule: "7 * * * *" },
  // `:17`, clear of the rollup. Kept in step with `CONTENT_PURGE_AT`.
  contentPurge: { cron: "span-content-purge", schedule: "17 * * * *" },
} as const satisfies Record<string, CronJob>;

/**
 * When the maintenance runs, and what Zeus is told of each run (IKN-157). The passes that follow a
 * boot are the services' own: they are not scheduled, so they are not reported.
 */
@Injectable()
export class MaintenanceCrons {
  constructor(
    private readonly runs: CronRuns,
    private readonly partitions: MaintenanceService,
    private readonly rollups: RollupService,
    private readonly contentPurge: ContentPurgeService,
  ) {}

  @Cron(MAINTENANCE_CRON.partitions.schedule)
  async maintainPartitions(): Promise<void> {
    await this.runs.run(MAINTENANCE_CRON.partitions, async () => partitionsOutcome(await this.partitions.daily()));
  }

  @Cron(MAINTENANCE_CRON.rollup.schedule)
  async rollUpMetrics(): Promise<void> {
    await this.runs.run(MAINTENANCE_CRON.rollup, async () => rollupOutcome(await this.rollups.hourly()));
  }

  @Cron(MAINTENANCE_CRON.contentPurge.schedule)
  async purgeContent(): Promise<void> {
    await this.runs.run(MAINTENANCE_CRON.contentPurge, async () =>
      contentPurgeOutcome(await this.contentPurge.hourly()),
    );
  }
}
