import { describe, expect, it } from "vitest";
import { rulesFor } from "./index";
import { memoryUsage } from "./memory-usage";

import type { RuleContext } from "../rule";
import type { HostUsageRow } from "./host-usage";

const ctxWith = (rows: HostUsageRow[]) =>
  ({ now: Date.parse("2026-12-29T18:00:00Z"), prisma: { $queryRaw: async () => rows } }) as unknown as RuleContext;

describe("memoryUsage (IKN-155)", () => {
  it("is evaluated with the others", () => {
    expect(rulesFor("ks-5-canada").map((rule) => rule.key)).toContain("memory_usage");
  });

  it("warns above 75 % and is critical above 90 %, each host under its own name", async () => {
    const observations = await memoryUsage("ks-5-canada").evaluate(
      ctxWith([
        { host: "ks-5-canada", used: 75n, total: 100n },
        { host: "ks-b", used: 76n, total: 100n },
        { host: "clio", used: 91n, total: 100n },
      ]),
    );

    expect(observations).toEqual([
      { service: "ks-5-canada", value: 75, breached: false, severity: "warning" },
      { service: "ks-b", value: 76, breached: true, severity: "warning" },
      { service: "clio", value: 91, breached: true, severity: "critical" },
    ]);
  });

  it("has no opinion on a host it has no sample of", async () => {
    expect(await memoryUsage("ks-b").evaluate(ctxWith([]))).toEqual([
      { service: "ks-b", value: null, breached: false },
    ]);
  });

  it("waits five minutes, so that one CI job does not raise it", () => {
    expect(memoryUsage("ks-b").forMs).toBe(5 * 60_000);
  });
});
