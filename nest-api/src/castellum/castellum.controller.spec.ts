import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CastellumController } from "./castellum.controller";

import type { Request } from "express";
import type { CastellumService } from "./castellum.service";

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
const ANSWER = { at: "2026-12-29T12:00:00.000Z", services: [] };

const asRequest = (authorization?: string) => ({ headers: { authorization } }) as unknown as Request;

describe("CastellumController", () => {
  const saved = { ...process.env };
  const services = vi.fn();
  const series = vi.fn();
  const build = () => new CastellumController({ services, series } as unknown as CastellumService);

  beforeEach(() => {
    Object.assign(process.env, ENV, { IKNOS_CASTELLUM_TOKEN: TOKEN });
    services.mockReset().mockResolvedValue(ANSWER);
    series.mockReset().mockResolvedValue({ service: "api-a", points: [] });
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  it("answers 503 when its token is absent or blank, whatever the caller sends", async () => {
    delete process.env.IKNOS_CASTELLUM_TOKEN;
    await expect(build().services(asRequest(`Bearer ${TOKEN}`))).rejects.toThrow(ServiceUnavailableException);
    process.env.IKNOS_CASTELLUM_TOKEN = "";
    await expect(build().services(asRequest("Bearer "))).rejects.toThrow(ServiceUnavailableException);
  });

  it("answers 401 to a missing, malformed or wrong token, and to another route's", async () => {
    process.env.IKNOS_SLI_TOKEN = "s".repeat(32);
    const controller = build();
    for (const header of [undefined, TOKEN, `Bearer ${"x".repeat(32)}`, `Bearer ${"s".repeat(32)}`]) {
      await expect(controller.services(asRequest(header))).rejects.toThrow(UnauthorizedException);
    }
    expect(services).not.toHaveBeenCalled();
  });

  it("answers the services to the right token", async () => {
    await expect(build().services(asRequest(`Bearer ${TOKEN}`))).resolves.toEqual(ANSWER);
  });

  it("answers one service's series to the right token only, for a day unless asked otherwise", async () => {
    const good = asRequest(`Bearer ${TOKEN}`);
    await expect(build().series("api-a", {}, asRequest())).rejects.toThrow(UnauthorizedException);
    expect(series).not.toHaveBeenCalled();
    await build().series("api-a", {}, good);
    await build().series("api-a", { days: "30" }, good);
    expect(series.mock.calls).toEqual([
      ["api-a", 1],
      ["api-a", 30],
    ]);
  });

  it("refuses a period it does not serve, and a service it does not know", async () => {
    const good = asRequest(`Bearer ${TOKEN}`);
    for (const days of ["0", "31", "1.5", "many", ""]) {
      await expect(build().series("api-a", { days }, good)).rejects.toThrow(BadRequestException);
    }
    series.mockResolvedValue(null);
    await expect(build().series("nobody", {}, good)).rejects.toThrow(NotFoundException);
  });
});
