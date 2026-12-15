import { describe, expect, it } from "vitest";
import { diskSpace } from "./disk-space";

import type { RuleContext } from "../rule";

const ctxWith = (rows: { host: string; used: bigint | null; total: bigint | null }[]) =>
  ({ now: Date.parse("2026-12-15T16:00:00Z"), prisma: { $queryRaw: async () => rows } }) as unknown as RuleContext;

describe("diskSpace on several hosts (IKN-122)", () => {
  it("observes every host's newest sample under its own name", async () => {
    const observations = await diskSpace("ks-5-canada").evaluate(
      ctxWith([
        { host: "ks-5-canada", used: 3n, total: 100n },
        { host: "ks-b", used: 96n, total: 100n },
      ]),
    );

    expect(observations).toEqual([
      { service: "ks-5-canada", value: 3, breached: false, severity: "warning" },
      { service: "ks-b", value: 96, breached: true, severity: "critical" },
    ]);
  });

  it("says nothing is known about its own host when it has no sample, and keeps the others", async () => {
    const observations = await diskSpace("ks-5-canada").evaluate(ctxWith([{ host: "ks-b", used: 86n, total: 100n }]));

    expect(observations[0]).toEqual({ service: "ks-5-canada", value: null, breached: false });
    expect(observations[1]).toMatchObject({ service: "ks-b", breached: true, severity: "warning" });
  });

  it("reads a refused statfs as unknown, never 0 %", async () => {
    const [observation] = await diskSpace("ks-b").evaluate(ctxWith([{ host: "ks-b", used: null, total: null }]));
    expect(observation).toEqual({ service: "ks-b", value: null, breached: false });
  });
});
