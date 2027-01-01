import { describe, expect, it, vi } from "vitest";
import { FleetService } from "./fleet.service";

import type { PrismaService } from "@db/prisma.service";

const row = { slot: 0n, quarter: 0n, durationMs: 20, bin: 17n };

describe("FleetService", () => {
  it("keeps two apps of one site apart, in two statements", async () => {
    const $queryRaw = vi
      .fn()
      .mockResolvedValueOnce([
        { ...row, app: 0n, calls: 2n },
        { ...row, app: 1n, slot: 3n, durationMs: null, bin: null, calls: 5n },
      ])
      .mockResolvedValueOnce([{ service: "site", ts: new Date(0) }]);
    const service = new FleetService({ $queryRaw } as unknown as PrismaService);

    const { apps } = await service.traffic(
      [
        { host: "x.test", path: "/a/api", service: "site" },
        { host: "unknown.test", path: "/api", service: null },
        { host: "x.test", path: "/b/api", service: "site" },
      ],
      "Europe/Paris",
    );

    expect($queryRaw).toHaveBeenCalledTimes(2);
    expect(apps[0].traffic).toMatchObject({ calls: 2 });
    expect(apps[0].traffic?.quarters[0]).toBe(2);
    expect(apps[0].traffic?.hists[0]).toEqual([[17, 2]]);
    expect(apps[1].traffic).toBeNull();
    expect(apps[2].traffic?.quarters.slice(0, 4)).toEqual([0, 0, 0, 5]);
    expect(apps[2].traffic?.volume.slice(0, 2)).toEqual([0, 5]);
    expect(apps[2].traffic?.hists.flat()).toEqual([]);
  });
});
