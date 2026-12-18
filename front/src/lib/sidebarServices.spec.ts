import { describe, expect, it } from "vitest";
import { isFailing, opensItself, pinnedOf, togglePin } from "./sidebarServices";

import type { ServiceGroup } from "./interfaces/serviceGroupTypes";
import type { Service } from "./services";

const svc = (name: string, status: "ok" | "error" | "stale" | null = "ok"): Service =>
  ({
    name,
    pm2Name: name,
    enabled: true,
    site: false,
    health: status === null ? null : { status },
    sparkline: [],
  }) as Service;

const group = (services: Service[]) =>
  ({ key: "g", title: "g", services: services.map((service) => ({ service })) }) as unknown as ServiceGroup;

describe("sidebar services", () => {
  it("counts only a failed probe as failing", () => {
    expect(isFailing(svc("a", "error"))).toBe(true);
    expect(isFailing(svc("a", "stale"))).toBe(false);
    expect(isFailing(svc("a", null))).toBe(false);
  });

  it("pins last and unpins in place", () => {
    expect(togglePin(["a"], "b")).toEqual(["a", "b"]);
    expect(togglePin(["a", "b", "c"], "b")).toEqual(["a", "c"]);
  });

  it("keeps pin order and drops services that are gone", () => {
    expect(pinnedOf([svc("a"), svc("b")], ["b", "gone", "a"]).map((s) => s.name)).toEqual(["b", "a"]);
  });

  it("opens a group on a failure or on the selected service only", () => {
    expect(opensItself(group([svc("a"), svc("b", "error")]), null)).toBe(true);
    expect(opensItself(group([svc("a"), svc("b")]), "b")).toBe(true);
    expect(opensItself(group([svc("a"), svc("b", "stale")]), null)).toBe(false);
  });
});
