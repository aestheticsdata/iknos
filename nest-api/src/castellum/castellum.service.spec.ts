import { ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { CastellumService } from "./castellum.service";

import type { PrismaService } from "@db/prisma.service";
import type { SignalsService } from "@metrics/signals.service";

const SEEN = new Date(Date.now() - 10_000);
const NAMES = ["api-a", "api-b"];

/** Two scraped services, whose signals are given. The SQL itself is held by `castellum.e2e-spec.ts`. */
const build = (signals: SignalsService["signals"]) =>
  new CastellumService(
    {
      service: {
        findMany: async () => NAMES.map((name) => ({ name, enabled: true, host: "h", logGlob: null, hosts: null })),
      },
      ingestOffset: { findMany: async () => [] },
      $queryRaw: async (sql: TemplateStringsArray) =>
        sql.join("").includes("metric_sample") ? NAMES.map((service) => ({ service, ts: SEEN })) : [],
    } as unknown as PrismaService,
    { signals } as unknown as SignalsService,
  );

const signal = (value: number | null) => ({ value, points: [] });
const READING = { throughput: signal(1), errorRate: signal(0), p95: signal(12) };

describe("CastellumService", () => {
  it("gives no figures for a service whose scan was cut short, and keeps the others", async () => {
    const signals = vi.fn(async (service: string) => {
      if (service === "api-a") throw new ServiceUnavailableException("too slow");
      return READING;
    });
    const { services } = await build(signals as unknown as SignalsService["signals"]).services();
    const seen = { status: "up", checkedAt: SEEN.toISOString() };

    expect(services).toEqual([
      { name: "api-a", ...seen, requestsPerMinute: null, errorRate: null, p95Ms: null },
      { name: "api-b", ...seen, requestsPerMinute: 60, errorRate: 0, p95Ms: 12 },
    ]);
  });

  it("shares one read between callers who ask at the same time, and reads again after", async () => {
    const signals = vi.fn(async () => READING);
    const service = build(signals as unknown as SignalsService["signals"]);
    const [first, second] = await Promise.all([service.services(), service.services()]);
    expect(second).toBe(first);
    expect(signals).toHaveBeenCalledTimes(NAMES.length);
    await service.services();
    expect(signals).toHaveBeenCalledTimes(2 * NAMES.length);
  });

  it("fails as a whole when the database does", async () => {
    const signals = vi.fn(async () => {
      throw new Error("pool timeout");
    });
    await expect(build(signals as unknown as SignalsService["signals"]).services()).rejects.toThrow("pool timeout");
  });
});
