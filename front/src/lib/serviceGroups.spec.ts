import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";
import { groupServices, healthTally, STANDALONE, serviceKind } from "@lib/serviceGroups";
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
  const groups = groupServices(
    [
      svc("vigilia-nest-api"),
      svc("halcyon", { site: true }),
      svc("pfa-front"),
      svc("vigilia-front"),
      svc("fighter", { site: true }),
      svc("pfa-nest-api"),
      svc("trekker-api"),
    ],
    "Standalone",
  );

  it("groups on the prefix, A→Z, with the prefix stripped from each label", () => {
    expect(groups.map((g) => g.title)).toEqual(["Pfa", "Vigilia", "Standalone"]);
    expect(groups[0].services.map((s) => s.label)).toEqual(["front", "nest-api"]);
  });

  it("puts a service with no sibling in the last group under its full name", () => {
    const last = groups.at(-1);
    expect(last?.key).toBe(STANDALONE);
    expect(last?.services.map((s) => s.label)).toEqual(["fighter", "halcyon", "trekker-api"]);
  });

  it("keeps a bare app row's name", () => {
    const [itinera] = groupServices([svc("itinera", { site: true }), svc("itinera-front")], "Standalone");
    expect(itinera.services.map((s) => s.label)).toEqual(["front", "itinera"]);
  });

  it("has no Standalone group when every service has a sibling", () => {
    expect(groupServices([svc("a-front"), svc("a-api")], "Standalone").map((g) => g.key)).toEqual(["a"]);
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
