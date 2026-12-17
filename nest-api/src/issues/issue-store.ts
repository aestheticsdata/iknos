import { logger } from "@common/logger";
import { Prisma } from "@generated/prisma/client";

import type { EventCap } from "./event-cap";
import type { IssueDb, PendingIssue } from "./interfaces/issueTypes";

/**
 * Folded issues into `issue` and `issue_event`, for the table pass and the Kafka grouper alike
 * (IKN-9, IKN-118). The two differ only in what a failure costs:
 *
 * - `writeIsolated` (the table pass): one fingerprint's failure costs that fingerprint and nothing
 *   else, because the pass's watermark has already moved and a throw would lose the whole batch.
 * - `writeAll` (the Kafka grouper, inside its transaction): any failure throws, the transaction
 *   rolls back with the dedup rows, and the batch is delivered again. Nothing is half-counted.
 */
export class IssueStore {
  constructor(private readonly cap: EventCap) {}

  async writeIsolated(db: IssueDb, pending: Map<string, PendingIssue>, now: number): Promise<void> {
    const written: PendingIssue[] = [];

    /*
     * Defence in depth behind the clamping, not instead of it. The loop is sequential and the
     * watermark has already advanced by the time it runs, so a throw here used to discard every
     * fingerprint ordered after it *and* every event row for the ones that had already
     * succeeded — up to a whole `BATCH_LIMIT` of grouping, lost to one row, with only a swallowed
     * log line to show for it.
     *
     * Clamping removes the failure this was actually seen with. This removes the class.
     */
    for (const one of pending.values()) {
      try {
        await this.upsert(db, one);
        written.push(one);
      } catch (err) {
        logger.error({ err, fingerprint: one.fingerprint, service: one.service }, "issue upsert failed");
      }
    }

    const events = await this.events(db, written, () => now);
    if (events.length === 0) return;
    try {
      await db.issueEvent.createMany({ data: events });
    } catch (err) {
      // The counts are already in `issue` and are the numbers on screen. Losing a pass's sample
      // rows costs a notch of one sparkline; taking the cycle down would cost the counts too.
      logger.error({ err, events: events.length }, "issue event batch failed");
    }
  }

  /**
   * The per-minute cap is booked on the occurrence's own minute, not the wall clock's: a replay
   * reads 72 hours in a few minutes, and capping on `now` would keep almost every sample row out of
   * `issue_event` — and with them the counts the 48 h chart sums.
   */
  async writeAll(db: IssueDb, pending: Map<string, PendingIssue>): Promise<void> {
    const all = [...pending.values()];
    for (const one of all) await this.upsert(db, one);
    const events = await this.events(db, all, (one) => one.sample.ts.getTime());
    if (events.length > 0) await db.issueEvent.createMany({ data: events });
  }

  /** A fresh per-minute cap: a rebuild starts from an empty `issue_event`. */
  resetCap(): void {
    this.cap.reset();
  }

  private async events(db: IssueDb, written: PendingIssue[], at: (one: PendingIssue) => number) {
    if (written.length === 0) return [];
    const ids = await this.idsFor(
      db,
      written.map((one) => one.fingerprint),
    );
    const events: Prisma.IssueEventCreateManyInput[] = [];

    for (const one of written) {
      const issueId = ids.get(one.fingerprint);
      if (issueId === undefined) continue;

      // One sample row per fingerprint per pass, and only while the minute has room. `count` was
      // already applied in full by the upsert, so a refused row loses a sample and not a number.
      if (!this.cap.allow(one.fingerprint, at(one))) continue;

      events.push({
        ts: one.sample.ts,
        issueId,
        service: one.service,
        traceId: one.sample.traceId,
        releaseTag: null,
        message: one.sample.message,
        stack: one.sample.stack,
        attrs: undefined,
        // What this one row stands for. Rows are samples — one per fingerprint per pass — so
        // counting them would draw a sparkline of how many passes saw the error rather than of
        // how often it threw. See the column's own comment in the schema.
        count: one.count,
      });
    }
    return events;
  }

  /**
   * One issue, created or folded into the existing row.
   *
   * `INSERT … ON DUPLICATE KEY UPDATE` on the unique fingerprint rather than a read-then-write:
   * the API's mutations can land between a read and a write, and the guarantee should not depend
   * on that being unlikely.
   *
   * **The assignment order is load-bearing.** MySQL evaluates them left to right and later ones
   * see the earlier writes, so `regression` is computed while `status` still holds its old value.
   * Swapping the two lines makes every resolved issue reopen as a non-regression, which is the
   * one case IKN-9 says must stand out.
   *
   * `first_seen` takes the earlier of the two (IKN-118): the Kafka grouper reads in offset order,
   * not timestamp order, so a batch can carry an occurrence older than the one that created the
   * row. On the table pass, which reads in `ts` order, it never moves.
   */
  private async upsert(db: IssueDb, one: PendingIssue): Promise<void> {
    await db.$executeRaw`
      INSERT INTO issue
        (fingerprint, service, type, message, culprit, level, level_name,
         status, first_seen, last_seen, event_count, sample)
      VALUES
        (${one.fingerprint}, ${one.service}, ${one.type}, ${one.message}, ${one.culprit},
         ${one.level}, ${one.levelName}, 'unresolved', ${one.firstTs}, ${one.lastTs}, ${one.count},
         ${JSON.stringify({ ts: one.sample.ts, traceId: one.sample.traceId, stack: one.sample.stack })})
      AS new
      ON DUPLICATE KEY UPDATE
        regression  = (issue.status = 'resolved') OR issue.regression,
        status      = IF(issue.status = 'resolved', 'unresolved', issue.status),
        first_seen  = LEAST(issue.first_seen, new.first_seen),
        last_seen   = GREATEST(issue.last_seen, new.last_seen),
        event_count = issue.event_count + new.event_count,
        message     = new.message,
        culprit     = new.culprit,
        level       = new.level,
        level_name  = new.level_name,
        sample      = new.sample`;
  }

  private async idsFor(db: IssueDb, fingerprints: string[]): Promise<Map<string, number>> {
    const rows = await db.$queryRaw<{ id: number; fingerprint: string }[]>`
      SELECT id, fingerprint FROM issue WHERE fingerprint IN (${Prisma.join(fingerprints)})`;

    return new Map(rows.map((row) => [row.fingerprint, Number(row.id)]));
  }
}
