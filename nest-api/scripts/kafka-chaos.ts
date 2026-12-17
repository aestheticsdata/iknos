/**
 * IKN-119: kill the broker and the consumers mid-flight, then prove zero loss and zero duplicates.
 *
 *   pnpm kafka:chaos            # needs the local broker (pnpm kafka:dev) and the dev MySQL
 *   pnpm kafka:chaos --keep     # leave the run's rows in log_entry for a look
 *
 * Run on demand only: it builds and boots a real API, so it is not a fast check and gates nothing.
 *
 * A generator appends numbered ECS lines to a fake PM2 file at a steady rate. A real API process
 * (`dist/src/main.js`, on `IKNOS_INGEST_TRANSPORT=kafka`) tails it, publishes, and stores through
 * its writer consumer. Meanwhile the script:
 *
 * 1. kills the API between the broker's ack and the file-offset write (`IKNOS_CHAOS_CRASH`);
 * 2. kills it between the MySQL commit and the Kafka offset commit;
 * 3. `kill -9`s the broker, keeps it down, starts it again;
 * 4. rotates the file the way pm2-logrotate does (copy, then truncate in place).
 *
 * Then `log_entry` must hold exactly one row per generated line, with the `event_id` the line's
 * position gives it (`fileEventId`): no gap, no duplicate, no stranger.
 */
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, createWriteStream, mkdirSync, rmSync, statSync, truncateSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { KafkaJS } from "@confluentinc/kafka-javascript";
import { CRASH_POINT } from "../src/chaos/crash-point";
import { fileEventId } from "../src/kafka/event-id";
import { KAFKA_TOPIC } from "../src/kafka/topics";
import { PrismaService } from "../src/prisma/prisma.service";

import type { ChildProcess } from "node:child_process";
import type { CrashPoint } from "../src/chaos/interfaces/chaosTypes";

const BROKER = "127.0.0.1:6902";
const HOST = "chaos";
const LINES_PER_SECOND = 50;
const ROOT = path.resolve(__dirname, "..", "..");
const KAFKA_HOME = path.join(ROOT, ".kafka");
const KAFKA_DIST = path.join(KAFKA_HOME, "kafka_2.13-4.4.0");
const JAVA_HOME = "/opt/homebrew/opt/openjdk@21";

const run = Date.now().toString(36);
const service = `chaos${run}`;
const dir = path.join(tmpdir(), `iknos-chaos-${run}`);
const file = path.join(dir, `${service}-out-0.log`);
const keep = process.argv.includes("--keep");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const say = (line: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${line}`);

/** One generated line: what the file got, and the id the pipeline must store it under. */
type Written = { seq: number; ts: Date; eventId: string };

// ── the generator ────────────────────────────────────────────────────────────────────────────────

const written: Written[] = [];
let paused = false;
let base = Date.now();

function writeLine() {
  const seq = written.length + 1;
  // One millisecond apart and strictly increasing: each line its own (event_id, ts).
  const ts = new Date(base + seq);
  const st = statSync(file, { bigint: true });
  appendFileSync(
    file,
    `${JSON.stringify({ "@timestamp": ts.toISOString(), "log.level": "info", message: `chaos seq ${seq}` })}\n`,
  );
  const eventId = fileEventId({ host: HOST, dev: st.dev, inode: st.ino, start: st.size }).toString("hex");
  written.push({ seq, ts, eventId });
}

function startGenerator() {
  appendFileSync(file, "");
  base = Date.now();
  return setInterval(() => {
    if (!paused) writeLine();
  }, 1000 / LINES_PER_SECOND);
}

// ── the API ──────────────────────────────────────────────────────────────────────────────────────

const apiLog = () => createWriteStream(path.join(dir, "api.log"), { flags: "a" });
let port = 0;
let api: ChildProcess | null = null;
const crashes: string[] = [];

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(typeof address === "object" && address !== null ? address.port : 0));
    });
  });
}

async function startApi(crash: CrashPoint | null) {
  const out = apiLog();
  const child = spawn(process.execPath, ["dist/src/main.js"], {
    cwd: path.join(ROOT, "nest-api"),
    env: {
      ...process.env,
      IKNOS_PORT: String(port),
      IKNOS_INGEST_TRANSPORT: "kafka",
      IKNOS_KAFKA_BROKERS: BROKER,
      IKNOS_PM2_LOG_GLOB: path.join(dir, "*.log"),
      IKNOS_NGINX_SHARED_LOG: path.join(dir, "no-nginx.log"),
      IKNOS_HOST_LABEL: HOST,
      // The second pass, so the process has done real work before it dies.
      ...(crash === null ? {} : { IKNOS_CHAOS_CRASH: `${crash}:2` }),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.pipe(out);
  child.stderr?.on("data", (chunk: Buffer) => {
    out.write(chunk);
    const hit = /IKNOS_CHAOS crashing at ([a-z-]+)/.exec(chunk.toString());
    if (hit) crashes.push(hit[1]);
  });
  api = child;
  if (crash === null) await until(healthy, 60_000, "API health");
}

async function healthy() {
  try {
    return (await fetch(`http://127.0.0.1:${port}/health`)).ok;
  } catch {
    return false;
  }
}

function exited(child: ChildProcess): Promise<NodeJS.Signals | null> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(child.signalCode);
  return new Promise((resolve) => child.once("exit", (_code, signal) => resolve(signal)));
}

async function killApi() {
  const child = api;
  api = null;
  if (child === null) return;
  child.kill("SIGKILL");
  await exited(child);
}

/** Restart the API so that it SIGKILLs itself at `point`, wait for that, then bring it back plain. */
async function crashAt(point: CrashPoint) {
  await killApi();
  await startApi(point);
  const child = api;
  const signal = child === null ? null : await Promise.race([exited(child), sleep(90_000).then(() => "timeout")]);
  if (signal !== "SIGKILL") throw new Error(`the API did not crash at ${point} (${signal})`);
  say(`  the API died at ${point}`);
  api = null;
  await startApi(null);
}

// ── the broker ───────────────────────────────────────────────────────────────────────────────────

function brokerPid(): string | null {
  const out = spawnSync("lsof", ["-ti", "tcp:6902", "-sTCP:LISTEN"], { encoding: "utf8" }).stdout.trim();
  return out === "" ? null : out.split("\n")[0];
}

async function brokerUp() {
  const admin = new KafkaJS.Kafka({ kafkaJS: { brokers: [BROKER], logLevel: KafkaJS.logLevel.NOTHING } }).admin();
  try {
    await admin.connect();
    await admin.fetchTopicOffsets(KAFKA_TOPIC.logs);
    return true;
  } catch {
    return false;
  } finally {
    await admin.disconnect().catch(() => undefined);
  }
}

async function bounceBroker() {
  const pid = brokerPid();
  if (pid === null) throw new Error("no broker listening on 6902");
  process.kill(Number(pid), "SIGKILL");
  await until(async () => brokerPid() === null, 15_000, "broker death");
  say("  broker killed; down for 10 s");
  await sleep(10_000);
  // Detached, so it outlives this script exactly as the one it replaces did.
  const out = createWriteStream(path.join(KAFKA_HOME, "logs", "chaos-broker.out"), { flags: "a" });
  await new Promise((resolve) => out.once("open", resolve));
  spawn(path.join(KAFKA_DIST, "bin", "kafka-server-start.sh"), [path.join(KAFKA_HOME, "server.properties")], {
    detached: true,
    stdio: ["ignore", out, out],
    env: {
      ...process.env,
      JAVA_HOME,
      PATH: `${JAVA_HOME}/bin:${process.env.PATH}`,
      KAFKA_HEAP_OPTS: "-Xms256m -Xmx512m",
      LOG_DIR: path.join(KAFKA_HOME, "logs"),
    },
  }).unref();
  await until(brokerUp, 120_000, "broker restart");
  say("  broker back");
}

async function topicEnd() {
  const admin = new KafkaJS.Kafka({ kafkaJS: { brokers: [BROKER], logLevel: KafkaJS.logLevel.NOTHING } }).admin();
  await admin.connect();
  try {
    const offsets = await admin.fetchTopicOffsets(KAFKA_TOPIC.logs);
    return offsets.reduce((sum, p) => sum + BigInt(p.high), 0n);
  } finally {
    await admin.disconnect();
  }
}

// ── MySQL ────────────────────────────────────────────────────────────────────────────────────────

const prisma = new PrismaService();
const stored = () => prisma.logEntry.count({ where: { service } });

/** Rotate a file the tailer has finished, as pm2-logrotate does: copy it aside, truncate in place. */
async function rotate() {
  paused = true;
  await until(async () => (await stored()) === written.length, 120_000, "catch-up before rotation");
  copyFileSync(file, `${file}.1`);
  truncateSync(file, 0);
  // The copy must not be tailed as a second file: it is outside the glob only by its extension.
  paused = false;
  say(`  rotated after line ${written.length}`);
}

async function until(test: () => Promise<boolean>, ms: number, what: string) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await test()) return;
    await sleep(500);
  }
  throw new Error(`timed out waiting for ${what}`);
}

// ── the run ──────────────────────────────────────────────────────────────────────────────────────

async function verify() {
  const rows = await prisma.logEntry.findMany({
    where: { service },
    select: { eventId: true, ts: true, message: true },
  });
  const want = new Map(written.map((w) => [`${w.eventId}|${w.ts.getTime()}`, w.seq]));
  const seen = new Map<number, number>();
  let strangers = 0;
  for (const row of rows) {
    const key = `${row.eventId === null ? "null" : Buffer.from(row.eventId).toString("hex")}|${row.ts.getTime()}`;
    const seq = want.get(key);
    if (seq === undefined || row.message !== `chaos seq ${seq}`) strangers += 1;
    else seen.set(seq, (seen.get(seq) ?? 0) + 1);
  }
  const missing = written.filter((w) => !seen.has(w.seq)).length;
  const duplicated = [...seen.values()].filter((n) => n > 1).length;
  return { rows: rows.length, missing, duplicated, strangers };
}

async function cleanup() {
  await prisma.logEntry.deleteMany({ where: { service } });
  await prisma.ingestOffset.deleteMany({ where: { host: HOST } });
  rmSync(dir, { recursive: true, force: true });
}

async function main() {
  if (!(await brokerUp())) throw new Error(`no broker on ${BROKER}: start it with pnpm kafka:dev`);
  say("building the API");
  if (spawnSync("pnpm", ["build"], { cwd: path.join(ROOT, "nest-api"), stdio: "ignore" }).status !== 0) {
    throw new Error("pnpm build failed");
  }
  mkdirSync(dir, { recursive: true });
  await prisma.$connect();
  port = await freePort();
  const topicStart = await topicEnd();

  say(`run ${run}: service ${service}, ${LINES_PER_SECOND} lines/s, file ${file}`);
  const generator = startGenerator();
  await startApi(null);
  await sleep(5000);

  say("1. kill the API between the broker's ack and the file-offset write");
  await crashAt(CRASH_POINT.afterPublish);
  await sleep(5000);
  say("2. kill the API between the MySQL commit and the Kafka offset commit");
  await crashAt(CRASH_POINT.afterStore);
  await sleep(5000);
  say("3. kill -9 the broker, restart it");
  await bounceBroker();
  await sleep(5000);
  say("4. rotate the file (copy + truncate)");
  await rotate();
  await sleep(5000);

  clearInterval(generator);
  say(`generator stopped at ${written.length} lines; waiting for the pipeline to drain`);
  await until(async () => (await stored()) >= written.length, 180_000, "drain");
  await sleep(5000); // a late duplicate would land now
  await killApi();

  const published = (await topicEnd()) - topicStart;
  const result = await verify();
  const pass =
    result.rows === written.length && result.missing === 0 && result.duplicated === 0 && result.strangers === 0;
  console.log("");
  console.log(`lines written        ${written.length}`);
  console.log(`records published    ${published} (${published - BigInt(written.length)} re-published after a crash)`);
  console.log(`rows in log_entry    ${result.rows}`);
  console.log(`missing / duplicated / unexpected   ${result.missing} / ${result.duplicated} / ${result.strangers}`);
  console.log(`crashes hit          ${crashes.join(", ")} + broker kill -9 + rotation`);
  console.log(pass ? "PASS" : "FAIL");

  if (!keep) await cleanup();
  await prisma.$disconnect();
  process.exit(pass ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await killApi();
  await prisma.$disconnect().catch(() => undefined);
  console.error(`run dir kept for a look: ${dir}`);
  process.exit(1);
});
