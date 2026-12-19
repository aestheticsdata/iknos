import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parse } from "@ingest/parser";
import { persistBatch } from "@ingest/writer";
import { RollupService } from "../src/maintenance/rollup.service";
import { loadDatabaseUrl, looksLikeProduction, openPrisma, refuseUnlessLoopback } from "./env";
import { kafkaHistoryRows } from "./kafkaHistory";
import { PROFILES } from "./profiles";
import { loadSpans } from "./spans-load";
import { mockTraffic, primeWhois } from "./traffic";

import type { PrismaService } from "@db/prisma.service";
import type { PrismaClient } from "@generated/prisma/client";
import type { LogRecord } from "@ingest/log-record";

/**
 * Loads the committed corpus under `mock/` into the database (IKN-61). One shot: it reads the
 * fixture files, shifts every timestamp by one delta so the newest line lands on "now", writes the
 * rows, and exits. Nothing runs behind it — the corpus does not move again until the next
 * `pnpm mock`.
 *
 * The API is never told. Once these rows are in MySQL it cannot distinguish mock from real, and it
 * must not try — there is no dev flag on any request path, here or anywhere.
 *
 * This file never imports `author.ts`. Loading must not regenerate; the committed files are the
 * source of truth, and `pnpm mock:author` is a different verb for a different, rarer act.
 *
 * Log lines take the exact production path: the real `parse()` from `@ingest/parser` (so a field
 * the parser does not promote cannot appear in the base by magic) and the real `persistBatch` from
 * `@ingest/writer` (so the clamps that guard the columns guard the corpus too).
 */

const MOCK_DIR = __dirname;
const CHUNK = 800;

/* ── guards, before the first byte is written ─────────────────────────────────────────────────── */

const wantsProduction = process.argv.includes("--production");

const discovered = loadDatabaseUrl();
const { url } = discovered;
const dsn = new URL(url);
refuseUnlessLoopback(dsn);

const isProduction = looksLikeProduction(discovered);
if (isProduction && !wantsProduction) {
  console.error("this looks like production (NODE_ENV or an ecosystem-sourced DATABASE_URL).");
  console.error("loading resets the data tables, real ingested rows included. If that is what you");
  console.error("want, say so: pnpm mock -- --production");
  process.exit(1);
}

/* ── the registry first — without its rows the rail is empty and no view opens ────────────────── */

/**
 * The MOCK registry, never the production one. `prisma/seed.ts` names the real fleet on ks-b,
 * and a dev database seeded from it puts the real project names into every screen — and so into
 * the demo film and its stills. The corpus is written for an invented fleet (`profiles.ts`, the
 * same names Zeus's mock uses), so the registry the dev database holds is derived from those
 * profiles: one row per profile, and any row the profiles do not name is removed, because a rail
 * that lists both fleets is neither. Dev only — the guards above refuse anything else.
 */
/**
 * The mock world's one machine (IKN-65). Every row the loader writes that names a host names this
 * one — left to the column default, the registry and the machine samples fell to the production
 * host's name, and the sidebar's host selector put it on camera beside `web01`.
 */
const MOCK_HOST = "web01";

/** How far back the corpus reaches; an open alert older than that predates the mock world. */
const CORPUS_DAYS = 7;

async function syncMockRegistry(prisma: PrismaClient): Promise<void> {
  const names = PROFILES.map((profile) => profile.name);
  for (const name of names) {
    await prisma.service.upsert({
      where: { name },
      create: { name, pm2Name: name, metricsUrl: null, healthUrl: null, host: MOCK_HOST },
      update: { host: MOCK_HOST },
    });
  }
  const removed = await prisma.service.deleteMany({ where: { name: { notIn: names } } });
  if (removed.count > 0) console.log(`registry: ${removed.count} row(s) outside the mock fleet removed`);
}

/**
 * The registry gate, unlocked. Signals and the runtime tile exist only for a service whose row
 * carries a `metricsUrl`, and the real fleet has exactly two instrumented apps — but the corpus
 * carries metrics for the whole fleet, and a demo that lights two tiles out of nineteen reads as
 * a half-finished product. So the loader fills the gap — **only where the seed left null**, so
 * the day an app gets real instrumentation, seed.ts sets the true URL and this never touches it.
 *
 * The placeholder points at the front's own port (3006 in dev and prod alike): it answers 200
 * HTML, the exposition parser reads zero samples out of it, and the scraper stays silent instead
 * of warning at a dead port every fifteen seconds — a warn line the collector would then ingest.
 * `healthUrl` is deliberately NOT filled: a probe at a dead port writes a failing row, and the
 * loader must not paint the fleet red to decorate it.
 */
const MOCK_METRICS_PLACEHOLDER = "http://127.0.0.1:3006/";

/* ── read the corpus ──────────────────────────────────────────────────────────────────────────── */

const readJson = <T>(file: string): T => JSON.parse(readFileSync(join(MOCK_DIR, file), "utf8")) as T;

type SeriesFile = Array<{
  service: string;
  name: string;
  labels: Record<string, string> | null;
  labelsHash: string;
  points: Array<[string, number]>;
}>;
type RollupFile = Array<{
  service: string;
  name: string;
  labels: Record<string, string> | null;
  labelsHash: string;
  hours: Array<[string, number, number, number, number, number]>;
}>;
type HealthFile = Array<{
  service: string;
  rows: Array<{
    ts: string;
    httpStatus: number | null;
    ok: boolean;
    latencyMs: number | null;
    error: string | null;
    checks: Record<string, { status: string; latencyMs: number }> | null;
    version: string | null;
  }>;
}>;
type HostFile = Array<{
  ts: string;
  cpuPct: number | null;
  load1: number;
  load5: number;
  load15: number;
  memUsedBytes: number;
  memTotalBytes: number;
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
}>;
type ProcessFile = Array<{
  ts: string;
  pm2Name: string;
  pm2Id: number;
  status: string;
  restarts: number;
  cpuPct: number | null;
  memBytes: number | null;
  startedAt: string | null;
  nodeVersion: string | null;
}>;
type IssueFile = Array<{
  fingerprint: string;
  service: string;
  type: string | null;
  message: string;
  culprit: string | null;
  level: number;
  levelName: string;
  status: string;
  regression: boolean;
  firstSeen: string;
  lastSeen: string;
  eventCount: number;
  sample: Record<string, unknown> | null;
  events: Array<{ ts: string; traceId: string | null; message: string; stack: string | null; count: number }>;
}>;
type AlertFile = Array<{
  ruleKey: string;
  service: string;
  severity: string;
  title: string;
  expr: string;
  threshold: number | null;
  unit: string | null;
  value: number | null;
  state: string;
  openedAt: string;
  pendingSince: string | null;
  firedAt: string | null;
  resolvedAt: string | null;
  ackedAt: string | null;
  occurrences: number;
  lastSeenAt: string;
  changes: Array<{ ts: string; fromState: string | null; toState: string; value: number | null }>;
}>;

const metrics = readJson<SeriesFile>("metrics.json");
const rollups = readJson<RollupFile>("rollups.json");
const health = readJson<HealthFile>("health.json");
const host = readJson<HostFile>("host.json");
const processes = readJson<ProcessFile>("processes.json");
const issues = readJson<IssueFile>("issues.json");
const alerts = readJson<AlertFile>("alerts.json");

/**
 * NDJSON log files, through the real parser. The service is the filename stem, exactly as the
 * tailer derives it from a PM2 log path. Plain lines (a Nest boot banner, a line cut mid-JSON)
 * carry no timestamp of their own and `parse()` stamps them "now" — here they inherit the line
 * above them plus 400 ms instead, which is where they sat in the stream that wrote them.
 */
const hasOwnTimestamp = (line: string): boolean => {
  if (!line.startsWith("{")) return false;
  try {
    const parsed: unknown = JSON.parse(line);
    return typeof parsed === "object" && parsed !== null && "@timestamp" in (parsed as Record<string, unknown>);
  } catch {
    return false;
  }
};

const logRecords: LogRecord[] = [];
const logsDir = join(MOCK_DIR, "logs");
for (const file of readdirSync(logsDir).sort()) {
  if (!file.endsWith(".ndjson")) continue;
  const service = basename(file, ".ndjson");
  let lastTs: number | null = null;
  for (const line of readFileSync(join(logsDir, file), "utf8").split("\n")) {
    if (line.trim() === "") continue;
    const record = parse(line, service, "out");
    if (record === null) continue;
    if (!hasOwnTimestamp(line)) record.ts = new Date((lastTs ?? Date.parse("2026-08-25T12:00:00Z")) + 400);
    lastTs = record.ts.getTime();
    logRecords.push(record);
  }
}

/* ── one delta for everything: newest corpus instant → now ────────────────────────────────────── */

let referenceMs = 0;
const see = (isoTs: string | null): void => {
  if (isoTs === null) return;
  const ms = Date.parse(isoTs);
  if (ms > referenceMs) referenceMs = ms;
};
for (const record of logRecords) referenceMs = Math.max(referenceMs, record.ts.getTime());
for (const series of metrics) for (const [t] of series.points) see(t);
for (const series of rollups) for (const [t] of series.hours) see(t);
for (const entry of health) for (const row of entry.rows) see(row.ts);
for (const row of host) see(row.ts);
for (const row of processes) see(row.ts);
for (const issue of issues) {
  see(issue.lastSeen);
  for (const event of issue.events) see(event.ts);
}
for (const alert of alerts) {
  see(alert.lastSeenAt);
  for (const change of alert.changes) see(change.ts);
}

const delta = Date.now() - referenceMs;
const shift = (isoTs: string): Date => new Date(Date.parse(isoTs) + delta);
const shiftOrNull = (isoTs: string | null): Date | null => (isoTs === null ? null : shift(isoTs));

/* ── write ────────────────────────────────────────────────────────────────────────────────────── */

const prisma = openPrisma(dsn);

/**
 * `persistBatch` wants the Nest `PrismaService`, but the only members it touches — `$transaction`,
 * `logEntry`, `ingestOffset` — are the client's own. The cast states that, once, here.
 */
const db = prisma as unknown as PrismaService;

/**
 * In dev the API usually keeps running while the corpus loads, and its schedulers (alert engine,
 * maintenance, samplers) share the tables being rewritten — a chunk insert can lose a lock race.
 * Three tries with a breath between them turn that from a failed load into a log line.
 */
async function withRetry<T>(label: string, run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (attempt >= 3) throw err;
      console.warn(`${label}: attempt ${attempt} lost a lock race, retrying — ${String(err).slice(0, 120)}`);
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
}

async function main(): Promise<void> {
  await syncMockRegistry(prisma);
  const unlocked = await prisma.service.updateMany({
    where: { metricsUrl: null },
    data: { metricsUrl: MOCK_METRICS_PLACEHOLDER },
  });
  if (unlocked.count > 0) console.log(`registry: metricsUrl filled on ${unlocked.count} uninstrumented service(s)`);

  /*
   * The engine's open alerts survive a reload. Every fixture episode is closed, so an open row
   * (`open_key` non-null) can only be the live engine's work — and wiping it made "5 alerts"
   * vanish in front of whoever was looking, for the minutes the engine needs to re-notice.
   * Resolved rows are the corpus's to reset; open ones belong to the present.
   */
  /*
   * Open alerts left by an earlier world — a service outside the mock fleet (a dev database that
   * once held the real registry), or opened before the corpus begins — are not the present: they
   * put real names and "firing for 104 days" on camera. Gone; the engine re-opens what is true.
   */
  const fleet = [...PROFILES.map((profile) => profile.name), MOCK_HOST];
  const stale = await prisma.alert.findMany({
    where: {
      openKey: { not: null },
      OR: [{ service: { notIn: fleet } }, { openedAt: { lt: new Date(Date.now() - CORPUS_DAYS * 86_400_000) } }],
    },
    select: { id: true },
  });
  const staleIds = stale.map((alert) => alert.id);
  await prisma.alertStateChange.deleteMany({ where: { alertId: { in: staleIds } } });
  await prisma.alert.deleteMany({ where: { id: { in: staleIds } } });

  const openAlerts = await prisma.alert.findMany({ where: { openKey: { not: null } }, select: { id: true } });
  const openIds = openAlerts.map((alert) => alert.id);

  /*
   * Reset, by default and on purpose: without it a second `pnpm mock` stacks a second corpus a few
   * minutes out of phase. Mock and real rows are indistinguishable by construction, so on ks-b
   * this also clears the real ingested history — accepted in IKN-61, retention capped it at 14
   * days anyway and the tailer refills within the minute. Two tables are never touched:
   * `app_user` (the account must survive every reload) and `ingest_offset` (deleting the tailer's
   * read positions would re-ingest every file as duplicates). `service` is never deleted either —
   * the seed owns its rows; the loader only fills the missing metricsUrl above.
   */
  const reset = await withRetry("reset", () =>
    prisma.$transaction([
      prisma.logEntry.deleteMany(),
      prisma.metricSample.deleteMany(),
      prisma.metricRollup.deleteMany(),
      prisma.healthCheck.deleteMany(),
      prisma.hostSample.deleteMany(),
      prisma.processSample.deleteMany(),
      prisma.issueEvent.deleteMany(),
      prisma.issue.deleteMany(),
      prisma.alertStateChange.deleteMany({ where: { alertId: { notIn: openIds } } }),
      prisma.alert.deleteMany({ where: { openKey: null } }),
      prisma.spanContent.deleteMany(),
      prisma.spanEvent.deleteMany(),
      prisma.span.deleteMany(),
    ]),
  );
  const cleared = reset.reduce((a, r) => a + r.count, 0);

  /* Logs, oldest first so autoincrement ids rise with ts — the keyset cursor ties on (ts, id).
   * Rows dated days back all land in the oldest partition that accepts them: partition planning
   * is forward-only (partitions.ts:78), which works — the RANGE stays satisfied and queries prune
   * — but retention will drop the whole block at once when that partition ages out. */
  logRecords.sort((a, b) => a.ts.getTime() - b.ts.getTime());
  for (const record of logRecords) record.ts = new Date(record.ts.getTime() + delta);
  // A week of visits for Traffic (mock/traffic.ts), dated on now already — no shift.
  const traffic = mockTraffic(Date.now());
  logRecords.push(...traffic.records);
  logRecords.sort((a, b) => a.ts.getTime() - b.ts.getTime());
  for (let i = 0; i < logRecords.length; i += CHUNK) {
    await withRetry("log_entry", () => persistBatch(db, logRecords.slice(i, i + CHUNK), []));
  }

  const sampleRows = metrics
    .flatMap((series) =>
      series.points.map(([t, value]) => ({
        ts: shift(t),
        service: series.service,
        name: series.name,
        labels: series.labels ?? undefined,
        labelsHash: series.labelsHash,
        value,
      })),
    )
    .concat(kafkaHistoryRows(Date.now()))
    .sort((a, b) => a.ts.getTime() - b.ts.getTime());
  for (let i = 0; i < sampleRows.length; i += CHUNK) {
    await withRetry("metric_sample", () => prisma.metricSample.createMany({ data: sampleRows.slice(i, i + CHUNK) }));
  }

  const rollupRows = rollups
    .flatMap((series) =>
      series.hours.map(([t, count, sum, min, max, last]) => ({
        // The corpus stamps an hour by its start; a rollup is stamped by its last reading (IKN-20),
        // which the corpus does not keep — one second before the hour ends stands in for it.
        ts: new Date(shift(t).getTime() + 3_600_000 - 1_000),
        service: series.service,
        name: series.name,
        labels: series.labels ?? undefined,
        labelsHash: series.labelsHash,
        count,
        sum,
        min,
        max,
        last,
      })),
    )
    .sort((a, b) => a.ts.getTime() - b.ts.getTime());
  for (let i = 0; i < rollupRows.length; i += CHUNK) {
    await withRetry("metric_rollup", () => prisma.metricRollup.createMany({ data: rollupRows.slice(i, i + CHUNK) }));
  }
  /*
   * The corpus's rollups stop where its raw samples start (−3 d), and the API only rolls up what its
   * raw window still holds — a day on a laptop. Left alone, every 7-day chart had a two-day hole.
   * The production rollup closes it now, over the raw samples just loaded.
   */
  const rolled = await new RollupService(db, CORPUS_DAYS).catchUp();

  const healthRows = health
    .flatMap((entry) =>
      entry.rows.map((row) => ({
        ts: shift(row.ts),
        service: entry.service,
        httpStatus: row.httpStatus,
        ok: row.ok,
        latencyMs: row.latencyMs,
        error: row.error,
        checks: row.checks ?? undefined,
        version: row.version,
      })),
    )
    .sort((a, b) => a.ts.getTime() - b.ts.getTime());
  for (let i = 0; i < healthRows.length; i += CHUNK) {
    await withRetry("health_check", () => prisma.healthCheck.createMany({ data: healthRows.slice(i, i + CHUNK) }));
  }

  const hostRows = host.map((row) => ({
    ts: shift(row.ts),
    host: MOCK_HOST,
    cpuPct: row.cpuPct,
    load1: row.load1,
    load5: row.load5,
    load15: row.load15,
    memUsedBytes: BigInt(row.memUsedBytes),
    memTotalBytes: BigInt(row.memTotalBytes),
    diskUsedBytes: row.diskUsedBytes === null ? null : BigInt(row.diskUsedBytes),
    diskTotalBytes: row.diskTotalBytes === null ? null : BigInt(row.diskTotalBytes),
  }));
  for (let i = 0; i < hostRows.length; i += CHUNK) {
    await withRetry("host_sample", () => prisma.hostSample.createMany({ data: hostRows.slice(i, i + CHUNK) }));
  }

  const processRows = processes.map((row) => ({
    ts: shift(row.ts),
    host: MOCK_HOST,
    pm2Name: row.pm2Name,
    pm2Id: row.pm2Id,
    status: row.status,
    restarts: row.restarts,
    cpuPct: row.cpuPct,
    memBytes: row.memBytes === null ? null : BigInt(row.memBytes),
    startedAt: shiftOrNull(row.startedAt),
    nodeVersion: row.nodeVersion,
  }));
  for (let i = 0; i < processRows.length; i += CHUNK) {
    await withRetry("process_sample", () => prisma.processSample.createMany({ data: processRows.slice(i, i + CHUNK) }));
  }

  let issueEvents = 0;
  for (const issue of issues) {
    /*
     * Upsert, not create: the fake fleet (IKN-64) keeps writing under the camera, and the running
     * API groups its error lines into issues by the same `fingerprintOf` the corpus was authored
     * with. Between the reset above and this loop the collector can already have re-created the
     * beacon `FetchError` issue from a live line — the unique fingerprint then refused the corpus
     * row and the whole load died on `issue_fingerprint_key`. The corpus wins on every scalar
     * (it carries the history the live row lacks); the live row's events stay beside the corpus's.
     */
    const row = {
      service: issue.service,
      type: issue.type,
      message: issue.message,
      culprit: issue.culprit,
      level: issue.level,
      levelName: issue.levelName,
      status: issue.status,
      regression: issue.regression,
      firstSeen: shift(issue.firstSeen),
      lastSeen: shift(issue.lastSeen),
      eventCount: issue.eventCount,
      // Same seam as the writer's `attrs as object`: JSON columns take the object whole.
      sample: issue.sample === null ? undefined : (issue.sample as object),
    };
    const created = await prisma.issue.upsert({
      where: { fingerprint: issue.fingerprint },
      create: { fingerprint: issue.fingerprint, ...row },
      update: row,
    });
    const events = issue.events
      .map((event) => ({
        ts: shift(event.ts),
        issueId: created.id,
        service: issue.service,
        traceId: event.traceId,
        message: event.message,
        stack: event.stack,
        count: event.count,
      }))
      .sort((a, b) => a.ts.getTime() - b.ts.getTime());
    await prisma.issueEvent.createMany({ data: events });
    issueEvents += events.length;
  }

  let alertChanges = 0;
  for (const alert of alerts) {
    // `open_key` is a STORED generated column MySQL computes itself; it is never assigned here,
    // and every fixture episode is closed so it computes to NULL and cannot collide with a live
    // alert the engine opens later.
    const created = await prisma.alert.create({
      data: {
        ruleKey: alert.ruleKey,
        service: alert.service,
        severity: alert.severity,
        title: alert.title,
        expr: alert.expr,
        threshold: alert.threshold,
        unit: alert.unit,
        value: alert.value,
        state: alert.state,
        openedAt: shift(alert.openedAt),
        pendingSince: shiftOrNull(alert.pendingSince),
        firedAt: shiftOrNull(alert.firedAt),
        resolvedAt: shiftOrNull(alert.resolvedAt),
        ackedAt: shiftOrNull(alert.ackedAt),
        occurrences: alert.occurrences,
        lastSeenAt: shift(alert.lastSeenAt),
      },
    });
    const changes = alert.changes
      .map((change) => ({
        ts: shift(change.ts),
        alertId: created.id,
        fromState: change.fromState,
        toState: change.toState,
        value: change.value,
      }))
      .sort((a, b) => a.ts.getTime() - b.ts.getTime());
    await prisma.alertStateChange.createMany({ data: changes });
    alertChanges += changes.length;
  }

  /* The AI pipeline runs (IKN-90), through the production OTLP parser and span writer. */
  const spans = await withRetry("span", () => loadSpans(db, MOCK_DIR, delta));

  /* Countries for those visits: the whois cache primed with invented answers, so Traffic names a
   * country for each and nothing is ever asked of the real provider about a documentation range. */
  const primed = await primeWhois(traffic.whois, process.env.REDIS_URL ?? "redis://127.0.0.1:6379").catch(
    (error: unknown) => {
      console.error(`whois cache not primed (${String(error).slice(0, 80)}) — Traffic shows no countries`);
      return 0;
    },
  );

  const newest = new Date(referenceMs + delta);
  const oldest = logRecords.length > 0 ? logRecords[0].ts : newest;
  console.log(`cleared ${cleared} rows, then loaded:`);
  console.log(`  log_entry          ${logRecords.length}`);
  console.log(`  metric_sample      ${sampleRows.length}`);
  console.log(`  access lines       ${traffic.records.length} (Traffic; ${primed} addresses placed)`);
  console.log(`  metric_rollup      ${rollupRows.length} (+ ${rolled.rows} rolled up over ${rolled.hours} h)`);
  console.log(`  health_check       ${healthRows.length}`);
  console.log(`  host_sample        ${hostRows.length}`);
  console.log(`  process_sample     ${processRows.length}`);
  console.log(`  issue              ${issues.length} (+ ${issueEvents} events)`);
  console.log(`  alert              ${alerts.length} (+ ${alertChanges} state changes)`);
  console.log(
    `  span               ${spans.stored}${spans.rejected > 0 ? ` (${spans.rejected} refused by the parser)` : ""}`,
  );
  console.log(`anchored on now: newest row ${newest.toISOString()}, oldest log ${oldest.toISOString()}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
