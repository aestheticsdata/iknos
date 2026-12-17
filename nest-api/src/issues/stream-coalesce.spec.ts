import { describe, expect, it } from "vitest";
import { coalesce } from "./coalesce";
import { coalesceStream, expireHeld, HOLD_MS } from "./stream-coalesce";

import type { GroupableRow } from "./coalesce";

const T = Date.UTC(2026, 11, 17, 12, 0, 0);
let next = 0n;
const row = (service: string, message: string, ms = 0): GroupableRow => {
  next += 1n;
  return {
    id: next,
    ts: new Date(T + ms),
    service,
    level: 50,
    levelName: "error",
    message,
    traceId: null,
    attrs: null,
  };
};

describe("coalesceStream", () => {
  it("coalesces a multi-line exception split across two batches", () => {
    const first = coalesceStream(
      [row("api", "TypeError: x is undefined"), row("api", "    at a (/app/a.js:1:1)")],
      [],
      T,
    );
    expect(first.closed).toEqual([]);
    expect(first.held).toHaveLength(1);

    const second = coalesceStream(
      [row("api", "    at b (/app/b.js:2:2)", 3), row("api", "RangeError: next one", 500)],
      first.held,
      T + 100,
    );
    expect(second.closed).toHaveLength(1);
    expect(second.closed[0].frames).toEqual(["    at a (/app/a.js:1:1)", "    at b (/app/b.js:2:2)"]);
    expect(second.held.map((h) => h.exception.head.message)).toEqual(["RangeError: next one"]);
  });

  it("closes what the table pass would close, and holds only each service's last exception", () => {
    const rows = [
      row("api", "Error: one"),
      row("web", "Error: two"),
      row("api", "    at f (/app/f.js:1:1)"),
      row("api", "Error: three", 10),
    ];
    const { closed, held } = coalesceStream(rows, [], T);
    const all = coalesce(rows).map((e) => e.head.message);
    expect([...closed, ...held.map((h) => h.exception)].map((e) => e.head.message).sort()).toEqual(all.sort());
    expect(held.map((h) => h.exception.head.message).sort()).toEqual(["Error: three", "Error: two"]);
  });

  it("keeps when an exception was first held, across batches", () => {
    const first = coalesceStream([row("api", "Error: held")], [], T);
    const second = coalesceStream([row("other", "Error: elsewhere")], first.held, T + 900);
    expect(second.held.find((h) => h.exception.head.service === "api")?.heldAt).toBe(T);
  });
});

describe("expireHeld", () => {
  it("counts what has waited long enough and keeps the rest", () => {
    const { held } = coalesceStream([row("api", "Error: old"), row("web", "Error: new")], [], T);
    held[1].heldAt = T + HOLD_MS;
    const out = expireHeld(held, T + HOLD_MS);
    expect(out.closed.map((e) => e.head.message)).toEqual(["Error: old"]);
    expect(out.held).toHaveLength(1);
  });
});
