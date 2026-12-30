import { CRON_STATUS } from "@src/zeus/zeus-names";
import { PURGE_MAX_BATCHES } from "./content-purge.service";

import type { CronOutcome } from "@src/zeus/interfaces/zeus-types";
import type { ContentPurgeReport } from "./interfaces/content-purge-types";
import type { MaintenanceReport } from "./maintenance.service";
import type { RollupReport } from "./rollup.service";

/**
 * How each maintenance job's run ended, in Zeus's words (IKN-157). The jobs log their own errors and
 * carry on, so a `null` report is a run that failed.
 */

const FAILED: CronOutcome = { status: CRON_STATUS.failed, summary: "failed, the error is in the API's log" };

export function partitionsOutcome(report: MaintenanceReport | null): CronOutcome {
  if (report === null) return FAILED;
  const { created, dropped, kept, rollupFailed } = report;
  const done = `${created.length} partitions created, ${dropped.length} dropped`;
  // The pass went on without it, but the raw days it had to drop are still there.
  if (rollupFailed) {
    return { status: CRON_STATUS.failed, summary: `${done}, ${kept.length} kept: the metric rollup failed` };
  }
  if (kept.length > 0) return { status: CRON_STATUS.ok, summary: `${done}, ${kept.length} kept: not rolled up yet` };
  if (created.length + dropped.length === 0) {
    return { status: CRON_STATUS.skipped, summary: "no partition to create or drop" };
  }
  return { status: CRON_STATUS.ok, summary: done };
}

export function rollupOutcome(report: RollupReport | null): CronOutcome {
  if (report === null) return FAILED;
  if (report.hours === 0) return { status: CRON_STATUS.skipped, summary: "no hour rolled up" };
  return { status: CRON_STATUS.ok, summary: `${report.hours} h rolled up, ${report.rows} rows` };
}

export function contentPurgeOutcome(report: ContentPurgeReport | null): CronOutcome {
  if (report === null) return FAILED;
  if (report.deleted === 0) return { status: CRON_STATUS.skipped, summary: "no expired content deleted" };
  const more = report.batches === PURGE_MAX_BATCHES ? ", the rest at the next pass" : "";
  return { status: CRON_STATUS.ok, summary: `${report.deleted} expired rows deleted${more}` };
}
