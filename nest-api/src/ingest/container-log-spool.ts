import { execFile, spawn } from "node:child_process";
import { appendFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { logger } from "@common/logger";
import { PS_ARGS, readContainers, readStampedLine, recentCursors } from "./container-line";
import { LineBuffer } from "./line-buffer";

import type { ChildProcessByStdio } from "node:child_process";
import type { Readable } from "node:stream";
import type { FollowedContainer, LogCursors, SpoolOptions } from "./interfaces/container-log-types";

const run = promisify(execFile);

const SWEEP_MS = 5000;
const DOCKER_TIMEOUT_MS = 10_000;
const MAX_BYTES = 20 * 1024 * 1024;
/** Three passes of the tailer. */
const SETTLE_MS = 3000;
/** For a container never seen: enough for one that started while Iknos was being replaced. */
const FIRST_READ = "10m";
const STREAM = { out: "out", error: "error" } as const;
type Stream = (typeof STREAM)[keyof typeof STREAM];
type Follower = ChildProcessByStdio<null, Readable, Readable>;

/**
 * Turns the output of a host's containers into files the tailer follows (CAR-30).
 *
 * Docker keeps a container's log in a folder only root reads, under an id that changes at each deploy. So this
 * runs `docker logs --follow` for each container of a Compose project, and writes what it says to
 * `<project>-<service>-out.log` and `-error.log`: PM2's own names, which `Pm2Source` already reads.
 *
 * The cursor of each container is saved once a second. After a restart the reading resumes from it: nothing is
 * lost, and only a process killed outright can write its last second twice.
 */
export class ContainerLogSpool {
  private readonly dir: string;
  private readonly docker: string;
  private readonly maxBytes: number;
  private readonly settleMs: number;
  private readonly followers = new Map<string, { child: Follower; done: Promise<unknown> }>();
  /** One write at a time in each file: the containers of one service share it while one replaces the other. */
  private readonly writes = new Map<string, Promise<void>>();
  private cursors: LogCursors = {};
  private dirty = false;
  private failing = false;
  private sweeping = false;
  private stopped = false;
  private timers: NodeJS.Timeout[] = [];

  constructor({ dir, docker = "docker", maxBytes = MAX_BYTES, settleMs = SETTLE_MS }: SpoolOptions) {
    this.dir = dir;
    this.docker = docker;
    this.maxBytes = maxBytes;
    this.settleMs = settleMs;
  }

  async start() {
    await mkdir(this.dir, { recursive: true, mode: 0o750 });
    this.cursors = recentCursors(await this.readCursors(), Date.now());
    await this.sweep();
    this.timers.push(
      setInterval(() => void this.sweep(), SWEEP_MS),
      setInterval(() => void this.saveCursors(), 1000),
    );
  }

  async stop() {
    this.stopped = true;
    for (const timer of this.timers) clearInterval(timer);
    const followers = [...this.followers.values()];
    for (const { child } of followers) child.kill();
    await Promise.all(followers.map(({ done }) => done));
    await this.saveCursors();
  }

  /** Follows the containers that are not followed yet. Never throws: without Docker, the other logs go on. */
  async sweep() {
    if (this.sweeping || this.stopped) return;
    this.sweeping = true;
    try {
      const { stdout } = await run(this.docker, PS_ARGS, { timeout: DOCKER_TIMEOUT_MS });
      if (this.failing) logger.info("docker answers again: its containers are followed");
      this.failing = false;
      for (const container of readContainers(stdout)) {
        if (!this.stopped && !this.followers.has(container.id)) this.follow(container);
      }
    } catch (err) {
      // Once, not every five seconds.
      if (!this.failing) logger.error({ err }, "docker does not list its containers: their logs are not read");
      this.failing = true;
    } finally {
      this.sweeping = false;
    }
  }

  private follow(container: FollowedContainer) {
    const from = this.cursors[container.id];
    const args = ["logs", "--follow", "--timestamps", "--since", from ?? FIRST_READ, container.id];
    const child = spawn(this.docker, args, { stdio: ["ignore", "pipe", "pipe"] });
    const closed = new Promise<void>((resolve) => {
      child.once("error", () => resolve());
      child.once("close", () => resolve());
    });
    const done = Promise.allSettled([
      closed,
      this.copy(child.stdout, container, STREAM.out),
      this.copy(child.stderr, container, STREAM.error),
    ]).then((results) => {
      // Followed again at the next sweep if it still runs, from its cursor.
      this.followers.delete(container.id);
      const failed = results.find((result) => result.status === "rejected");
      if (failed) logger.error({ err: failed.reason, container: container.service }, "container log not copied");
    });
    this.followers.set(container.id, { child, done });
  }

  /** Reading waits for the writing, so a talkative container fills Docker's pipe and not this process's memory. */
  private async copy(input: Readable, container: FollowedContainer, stream: Stream) {
    const file = path.join(this.dir, `${container.service}-${stream}.log`);
    const from = this.cursors[container.id];
    const buffer = new LineBuffer();
    for await (const chunk of input) {
      buffer.push(chunk as Buffer);
      const texts: string[] = [];
      let last: string | null = null;
      for (let line = buffer.nextLine(); line !== null; line = buffer.nextLine()) {
        const stamped = readStampedLine(line);
        // Not stamped: said by the `docker` command itself, for example that the container is gone.
        // `--since` includes the line at the cursor, which is already written.
        if (!stamped || (from !== undefined && stamped.stamp <= from)) continue;
        texts.push(`${stamped.text}\n`);
        last = stamped.stamp;
      }
      if (last === null) continue;
      await this.append(file, texts.join(""));
      if (last > (this.cursors[container.id] ?? "")) this.cursors[container.id] = last;
      this.dirty = true;
    }
  }

  private append(file: string, text: string) {
    const write = (this.writes.get(file) ?? Promise.resolve()).then(async () => {
      await this.setAsideIfFull(file);
      await appendFile(file, text, { mode: 0o640 });
    });
    // The next write must not fail because this one did.
    this.writes.set(
      file,
      write.catch(() => undefined),
    );
    return write;
  }

  /** `<file>.1` is out of the tailer's pattern. The pause lets it read the end first. */
  private async setAsideIfFull(file: string) {
    const size = await stat(file).then(
      (found) => found.size,
      () => 0,
    );
    // While stopping there is no time to wait: the next process sets it aside.
    if (size < this.maxBytes || this.stopped) return;
    await sleep(this.settleMs);
    await rename(file, `${file}.1`);
  }

  private get cursorFile() {
    return path.join(this.dir, "cursors.json");
  }

  private async readCursors(): Promise<LogCursors> {
    try {
      return JSON.parse(await readFile(this.cursorFile, "utf8"));
    } catch {
      return {};
    }
  }

  /** Written beside, then renamed: a process killed halfway leaves the previous cursors, not half a file. */
  private async saveCursors() {
    if (!this.dirty) return;
    this.dirty = false;
    try {
      await writeFile(`${this.cursorFile}.new`, JSON.stringify(this.cursors), { mode: 0o640 });
      await rename(`${this.cursorFile}.new`, this.cursorFile);
    } catch (err) {
      this.dirty = true;
      logger.error({ err }, "container log cursors not saved");
    }
  }
}
