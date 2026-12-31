import {
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItineraController } from "./itinera.controller";

import type { PrismaService } from "@db/prisma.service";
import type { Request } from "express";
import type { FleetService } from "./fleet.service";
import type { ItineraService } from "./itinera.service";

const ENV = {
  DATABASE_URL: "mysql://x/y",
  REDIS_URL: "redis://x",
  IKNOS_PORT: "4310",
  IKNOS_LOG_LEVEL: "info",
  IKNOS_COOKIE_SECRET: "k".repeat(64),
  IKNOS_RETENTION_DAYS: "14",
  IKNOS_PM2_LOG_GLOB: "/tmp/*.log",
};

const TOKEN = "t".repeat(32);
const OPERATION = {
  service: "iknos",
  method: "GET",
  route: "/api/logs",
  from: "2026-12-18T10:00:00Z",
  to: "2026-12-18T11:00:00Z",
};
const SEEN = { service: "iknos", method: "POST", path: "/api/ingest", status: "202", after: "2026-12-18T10:00:00Z" };

const TRAFFIC = { ...OPERATION, bucketMs: "900000", timeZone: "Europe/Paris" };
const FLEET = { apps: "iknos.1991computer.com/api,nobody.example/api", timeZone: "Europe/Paris" };

const asRequest = (authorization?: string) => ({ headers: { authorization } }) as unknown as Request;

describe("ItineraController", () => {
  const saved = { ...process.env };
  const operation = vi.fn();
  const seen = vi.fn();
  const traffic = vi.fn();
  const fleet = vi.fn();
  const findFirst = vi.fn();
  const findMany = vi.fn();

  const build = () =>
    new ItineraController(
      { service: { findFirst, findMany } } as unknown as PrismaService,
      { operation, seen, traffic } as unknown as ItineraService,
      { traffic: fleet } as unknown as FleetService,
    );

  beforeEach(() => {
    Object.assign(process.env, ENV, { IKNOS_ITINERA_TOKEN: TOKEN });
    operation.mockReset().mockResolvedValue({ requests: 0 });
    seen.mockReset().mockResolvedValue({ line: null });
    fleet.mockReset().mockResolvedValue({ apps: [] });
    traffic.mockReset().mockResolvedValue({ calls: 0 });
    findFirst.mockReset().mockResolvedValue({ logGlob: null, hosts: "iknos.example.net" });
    findMany
      .mockReset()
      .mockResolvedValue([{ name: "iknos-front", logGlob: "/var/log/nginx/iknos.access.log", hosts: null }]);
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  it("answers 503 when no token is configured, whatever the caller sends", async () => {
    delete process.env.IKNOS_ITINERA_TOKEN;
    await expect(build().operation(OPERATION, asRequest(`Bearer ${TOKEN}`))).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it("answers 401 to a missing or wrong token, on every route", async () => {
    const controller = build();
    await expect(controller.operation(OPERATION, asRequest())).rejects.toThrow(UnauthorizedException);
    await expect(controller.seen(SEEN, asRequest(`Bearer ${"x".repeat(32)}`))).rejects.toThrow(UnauthorizedException);
    await expect(controller.traffic(TRAFFIC, asRequest())).rejects.toThrow(UnauthorizedException);
    await expect(controller.fleetTraffic(FLEET, asRequest())).rejects.toThrow(UnauthorizedException);
    expect(fleet).not.toHaveBeenCalled();
    expect(traffic).not.toHaveBeenCalled();
    expect(operation).not.toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
  });

  it("does not open the SLI token's door: Zeus's token is not Itinera's", async () => {
    Object.assign(process.env, { IKNOS_SLI_TOKEN: "s".repeat(32) });
    await expect(build().operation(OPERATION, asRequest(`Bearer ${"s".repeat(32)}`))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it("answers 404 for an unknown service and 422 for one with no access log", async () => {
    findFirst.mockResolvedValueOnce(null);
    await expect(build().operation(OPERATION, asRequest(`Bearer ${TOKEN}`))).rejects.toThrow(NotFoundException);
    findFirst.mockResolvedValueOnce({ logGlob: null, hosts: null });
    await expect(build().seen(SEEN, asRequest(`Bearer ${TOKEN}`))).rejects.toThrow(UnprocessableEntityException);
  });

  it("hands the checked query to the service", async () => {
    await build().operation(OPERATION, asRequest(`Bearer ${TOKEN}`));
    expect(operation).toHaveBeenCalledWith(
      expect.objectContaining({ method: "GET", route: "/api/logs", bucketMs: 120_000 }),
    );
    await build().seen(SEEN, asRequest(`Bearer ${TOKEN}`));
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ path: "/api/ingest", status: 202 }));
  });

  it("hands the traffic read its intervals and its time zone", async () => {
    await build().traffic(TRAFFIC, asRequest(`Bearer ${TOKEN}`));
    expect(traffic).toHaveBeenCalledWith(expect.objectContaining({ bucketMs: 900_000, timeZone: "Europe/Paris" }));
  });

  it("reads the fleet with the apps no site serves left unnamed, never refused", async () => {
    await build().fleetTraffic(FLEET, asRequest(`Bearer ${TOKEN}`));
    expect(findMany).toHaveBeenCalledOnce();
    expect(fleet).toHaveBeenCalledWith(
      [
        { host: "iknos.1991computer.com", path: "/api", service: "iknos-front" },
        { host: "nobody.example", path: "/api", service: null },
      ],
      "Europe/Paris",
    );
  });

  it("finds the site by the domain Itinera's production URL has, and says when none serves it", async () => {
    const { service: _, ...byHost } = OPERATION;
    await build().operation({ ...byHost, host: "iknos.1991computer.com" }, asRequest(`Bearer ${TOKEN}`));
    expect(operation).toHaveBeenCalledWith(expect.objectContaining({ service: "iknos-front" }));
    await expect(
      build().operation({ ...byHost, host: "nobody.example" }, asRequest(`Bearer ${TOKEN}`)),
    ).rejects.toThrow(NotFoundException);
  });
});
