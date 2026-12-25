import { chmod, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContainerLogSpool } from "./container-log-spool";

const ID = "be70c7f736e996498ee0abef5cd5d9c79884e8bdffc53aa9d6893c56b03526c6";
const stamp = (second: number) => `2026-12-25T14:08:0${second}.000000000Z`;

/** A `docker` that lists one container, prints its two files, then follows or ends. It notes how it was called. */
const FAKE = `#!/bin/sh
here=$(dirname "$0")
echo "$*" >> "$here/calls"
if [ "$1" = ps ]; then printf '${ID}\\tcartwell\\torders\\n'; exit 0; fi
cat "$here/stdout"
cat "$here/stderr" >&2
exec sleep 30
`;

describe("ContainerLogSpool", () => {
  let root: string;
  let dir: string;
  let spool: ContainerLogSpool;
  const open = (maxBytes?: number) =>
    new ContainerLogSpool({ dir, docker: path.join(root, "docker"), maxBytes, settleMs: 0 });
  const read = (name: string) => readFile(path.join(dir, name), "utf8");
  const say = (out: string, err = "") =>
    Promise.all([writeFile(path.join(root, "stdout"), out), writeFile(path.join(root, "stderr"), err)]);

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "iknos-spool-"));
    dir = path.join(root, "logs");
    await writeFile(path.join(root, "docker"), FAKE);
    await chmod(path.join(root, "docker"), 0o755);
    spool = open();
  });
  afterEach(() => spool.stop());

  it("writes each stream under the name PM2 would give it, without Docker's stamp", async () => {
    await say(`${stamp(1)} {"message":"été"}\n`, `${stamp(2)} it broke\n`);
    await spool.start();
    await vi.waitFor(async () => {
      expect(await read("cartwell-orders-out.log")).toBe('{"message":"été"}\n');
      expect(await read("cartwell-orders-error.log")).toBe("it broke\n");
    });
  });

  it("resumes after the last line written, and writes none twice", async () => {
    await say(`${stamp(1)} one\n${stamp(2)} two\n`);
    await spool.start();
    await vi.waitFor(async () => expect(await read("cartwell-orders-out.log")).toBe("one\ntwo\n"));
    await spool.stop();

    await say(`${stamp(2)} two\n${stamp(3)} three\n`);
    spool = open();
    await spool.start();
    await vi.waitFor(async () => expect(await read("cartwell-orders-out.log")).toBe("one\ntwo\nthree\n"));
    expect(await readFile(path.join(root, "calls"), "utf8")).toContain(`--since ${stamp(2)} ${ID}`);
  });

  it("sets a full file aside", async () => {
    await say(`${stamp(1)} one\n`);
    await spool.start();
    await vi.waitFor(async () => expect(await read("cartwell-orders-out.log")).toBe("one\n"));
    await spool.stop();

    await say(`${stamp(2)} two\n`);
    spool = open(1);
    await spool.start();
    await vi.waitFor(async () => expect(await read("cartwell-orders-out.log")).toBe("two\n"));
    expect(await read("cartwell-orders-out.log.1")).toBe("one\n");
  });

  it("starts without Docker", async () => {
    spool = new ContainerLogSpool({ dir, docker: path.join(root, "absent") });
    await expect(spool.start()).resolves.toBeUndefined();
  });
});
