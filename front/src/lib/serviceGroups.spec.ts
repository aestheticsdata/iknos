import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";
import { groupServices, healthTally, serviceKind } from "@lib/serviceGroups";
import { describe, expect, it } from "vitest";

import type { Service } from "@lib/services";

const svc = (name: string, extra: Partial<Service> = {}): Service => ({
  name,
  pm2Name: name,
  enabled: true,
  site: false,
  health: null,
  sparkline: [],
  ...extra,
});

const health = (status: "ok" | "error" | "stale") => ({
  status,
  httpStatus: null,
  latencyMs: null,
  checkedAt: "2026-12-18T00:00:00Z",
  checks: null,
});

describe("serviceKind", () => {
  it("reads the suffix", () => {
    expect(serviceKind(svc("pfa-front"))).toBe(SERVICE_KIND.front);
    expect(serviceKind(svc("pfa-nest-api"))).toBe(SERVICE_KIND.api);
    expect(serviceKind(svc("bkmk-server"))).toBe(SERVICE_KIND.api);
    expect(serviceKind(svc("bots-runner"))).toBe(SERVICE_KIND.worker);
  });

  it("falls back on whether nginx serves it", () => {
    expect(serviceKind(svc("halcyon", { site: true }))).toBe(SERVICE_KIND.front);
    expect(serviceKind(svc("hiwaysim"))).toBe(SERVICE_KIND.api);
  });
});

describe("groupServices", () => {
  const groups = groupServices([
    svc("vigilia-nest-api"),
    svc("halcyon", { site: true }),
    svc("pfa-front"),
    svc("vigilia-front"),
    svc("fighter", { site: true }),
    svc("pfa-nest-api"),
    svc("trekker-api"),
  ]);

  it("keeps every app in one A→Z list, groups and single services alike", () => {
    expect(groups.map((g) => g.title)).toEqual(["fighter", "halcyon", "Pfa", "trekker-api", "Vigilia"]);
  });

  it("strips the prefix from the labels of a group", () => {
    expect(groups.find((g) => g.key === "pfa")?.services.map((s) => s.label)).toEqual(["front", "nest-api"]);
  });

  it("gives an app of one service its full name, and no catch-all group", () => {
    const trekker = groups.find((g) => g.key === "trekker");
    expect(trekker?.services.map((s) => s.label)).toEqual(["trekker-api"]);
    expect(groups.every((g) => g.services.length >= 1)).toBe(true);
    expect(groups.some((g) => g.title === "Standalone")).toBe(false);
  });

  it("keeps a bare app row's name", () => {
    const [itinera] = groupServices([svc("itinera", { site: true }), svc("itinera-front")]);
    expect(itinera.services.map((s) => s.label)).toEqual(["front", "itinera"]);
  });
});

describe("healthTally", () => {
  it("counts answering and failing probes only", () => {
    const tally = healthTally([
      svc("a", { health: health("ok") }),
      svc("b", { health: health("ok") }),
      svc("c", { health: health("error") }),
      svc("d", { health: health("stale") }),
      svc("e"),
    ]);
    expect(tally).toEqual({ ok: 2, down: 1 });
  });
});
