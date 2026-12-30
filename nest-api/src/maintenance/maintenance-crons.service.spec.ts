import { CronRuns } from "@src/zeus/cron-runs";
import { ZEUS_ENDPOINT } from "@src/zeus/zeus-names";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentPurgeService, PURGE_BATCH_ROWS } from "./content-purge.service";
import { MaintenanceService } from "./maintenance.service";
import { MAINTENANCE_CRON, MaintenanceCrons } from "./maintenance-crons.service";
import { partitionName } from "./partitions";
import { RollupService } from "./rollup.service";

import type { PrismaService } from "@db/prisma.service";
import type { ZeusClient } from "@src/zeus/zeus-client";
import type { RollupGate } from "./maintenance.service";

/** What Zeus is told of each cron (IKN-157), through the real jobs, over a database that is replaced. */

type FakeDb = { queryRaw?: () => Promise<unknown>; executeRaw?: () => Promise<number>; rollups?: RollupGate };

const HOUR_MS = 3_600_000;
const expired = partitionName(new Date(Date.now() - 10 * 24 * HOUR_MS));
const dbDown = () => Promise.reject(new Error("Can't reach database server at 127.0.0.1:3306"));

function rig({ queryRaw = async () => [], executeRaw = async () => 0, rollups }: FakeDb) {
  const send = vi.fn<ZeusClient["send"]>(async () => undefined);
  const db = { $queryRaw: queryRaw, $executeRaw: executeRaw, $executeRawUnsafe: async () => 0 };
  const prisma = {
    ...db,
    $transaction: (work: (tx: typeof db) => Promise<number>) => work(db),
  } as unknown as PrismaService;
  const crons = new MaintenanceCrons(
    new CronRuns({ send } as unknown as ZeusClient),
    new MaintenanceService(prisma, { retentionDays: 3, daysAhead: 0, rollups }),
    new RollupService(prisma, 3),
    new ContentPurgeService(prisma),
  );
  return { crons, send };
}

const reported = (send: ReturnType<typeof rig>["send"]) => {
  expect(send).toHaveBeenCalledOnce();
  expect(send.mock.calls[0][0]).toBe(ZEUS_ENDPOINT.cronRuns);
  return send.mock.calls[0][1];
};

describe("the partition cron", () => {
  const partitions = (...names: string[]) =>
    names.map((name) => ({ TABLE_NAME: "metric_sample", PARTITION_NAME: name }));

  it("says what it created and dropped", async () => {
    const { crons, send } = rig({ queryRaw: async () => partitions(expired, "p_future") });
    await crons.maintainPartitions();
    expect(reported(send)).toMatchObject({
      ...MAINTENANCE_CRON.partitions,
      status: "ok",
      summary: "0 partitions created, 1 dropped",
    });
  });

  it("is skipped with nothing to do", async () => {
    const { crons, send } = rig({ queryRaw: async () => partitions("p_future") });
    await crons.maintainPartitions();
    expect(reported(send)).toMatchObject({ status: "skipped" });
  });

  it("is failed when the database does not answer, without the error's message", async () => {
    const { crons, send } = rig({ queryRaw: dbDown });
    await crons.maintainPartitions();
    expect(reported(send)).toMatchObject({ status: "failed", summary: "failed, the error is in the API's log" });
  });

  it("is failed when the rollup it waits on fails, since the raw days stay", async () => {
    const rollups = { catchUp: dbDown, catchUpInBackground: () => undefined };
    const { crons, send } = rig({ queryRaw: async () => partitions(expired, "p_future"), rollups });
    await crons.maintainPartitions();
    expect(reported(send)).toMatchObject({
      status: "failed",
      summary: "0 partitions created, 0 dropped, 1 kept: the metric rollup failed",
    });
  });

  it("says which days it kept when their hours are not rolled up yet", async () => {
    const rollups = { catchUp: async () => ({ through: null }), catchUpInBackground: () => undefined };
    const { crons, send } = rig({ queryRaw: async () => partitions(expired, "p_future"), rollups });
    await crons.maintainPartitions();
    expect(reported(send)).toMatchObject({
      status: "ok",
      summary: "0 partitions created, 0 dropped, 1 kept: not rolled up yet",
    });
  });
});

describe("the rollup cron", () => {
  // At :07, as in production: in the first two minutes of an hour, the hour before is not owed yet.
  beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-30T10:07:00Z") }));
  afterEach(() => void vi.useRealTimers());

  /** The newest rollup is this many hours old. */
  const newest = (hours: number) => async () => [{ ts: new Date(Date.now() - hours * HOUR_MS) }];

  it("says how many hours it rolled up", async () => {
    const { crons, send } = rig({ queryRaw: newest(2), executeRaw: async () => 40 });
    await crons.rollUpMetrics();
    expect(reported(send)).toMatchObject({
      ...MAINTENANCE_CRON.rollup,
      status: "ok",
      summary: "1 h rolled up, 40 rows",
    });
  });

  it("is skipped when every finished hour is already rolled up", async () => {
    const { crons, send } = rig({ queryRaw: newest(0) });
    await crons.rollUpMetrics();
    expect(reported(send)).toMatchObject({ status: "skipped" });
  });

  it("is failed when the database does not answer", async () => {
    const { crons, send } = rig({ queryRaw: dbDown });
    await crons.rollUpMetrics();
    expect(reported(send)).toMatchObject({ status: "failed" });
  });
});

describe("the content purge cron", () => {
  it("says how many rows it deleted", async () => {
    const { crons, send } = rig({ executeRaw: async () => 12 });
    await crons.purgeContent();
    expect(reported(send)).toMatchObject({
      ...MAINTENANCE_CRON.contentPurge,
      status: "ok",
      summary: "12 expired rows deleted",
    });
  });

  it("says when it stopped before the end of a backlog", async () => {
    const { crons, send } = rig({ executeRaw: async () => PURGE_BATCH_ROWS });
    await crons.purgeContent();
    expect(reported(send)).toMatchObject({ status: "ok", summary: expect.stringContaining("the rest at the next") });
  });

  it("is skipped when nothing has expired", async () => {
    const { crons, send } = rig({});
    await crons.purgeContent();
    expect(reported(send)).toMatchObject({ status: "skipped" });
  });

  it("is failed when the database does not answer", async () => {
    const { crons, send } = rig({ executeRaw: dbDown });
    await crons.purgeContent();
    expect(reported(send)).toMatchObject({ status: "failed" });
  });
});

describe("the names Zeus knows the crons by", () => {
  it.each(Object.values(MAINTENANCE_CRON))("$cron is a slug, on five fields", ({ cron, schedule }) => {
    expect(cron).toMatch(/^[a-z0-9][a-z0-9-]{0,63}$/);
    expect(schedule.split(" ")).toHaveLength(5);
  });
});
