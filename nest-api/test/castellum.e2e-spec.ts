import { PrismaService } from "@db/prisma.service";
import { persistBatch } from "@ingest/writer";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestApp } from "./helpers";

import type { ServiceSeries, ServiceState, ServiceStates } from "@contracts/castellum";
import type { LogRecord } from "@ingest/log-record";
import type { INestApplication } from "@nestjs/common";

/** `GET /api/castellum/services` against MySQL (IKN-154): the four scans, and what may come out. */

const TOKEN = "e2e-castellum-token-0123456789";
const HOST = "e2e-castellum";
const LOG = "/e2e/castellum.access.log";
const NAMES = {
  api: "e2e-cas-api",
  down: "e2e-cas-down",
  site: "e2e-cas-site",
  quiet: "e2e-cas-quiet",
  unread: "e2e-cas-unread",
  bare: "e2e-cas-bare",
  paused: "e2e-cas-paused",
};
const ALL = Object.values(NAMES);
const KEYS = ["checkedAt", "errorRate", "name", "p95Ms", "requestsPerMinute", "status"];

const savedToken = process.env.IKNOS_CASTELLUM_TOKEN;
const now = Date.now();
const ago = (seconds: number) => new Date(now - seconds * 1000);

let app: INestApplication;
let prisma: PrismaService;

const clean = async () => {
  await prisma.service.deleteMany({ where: { name: { in: ALL } } });
  await prisma.healthCheck.deleteMany({ where: { service: { in: ALL } } });
  await prisma.metricSample.deleteMany({ where: { service: { in: ALL } } });
  await prisma.logEntry.deleteMany({ where: { service: { in: ALL } } });
  await prisma.ingestOffset.deleteMany({ where: { host: HOST } });
};

/** Twenty lines, 10 to 200 ms, two of them 5xx, and one that nginx did not time. */
const accessLines = (service: string): LogRecord[] =>
  Array.from({ length: 21 }, (_, i) => ({
    ts: ago(30 + i),
    service,
    level: 30,
    levelName: "info",
    logger: "nginx.access",
    message: "GET /secret-path",
    traceId: null,
    httpMethod: "GET",
    route: "/secret-path",
    statusCode: i < 2 ? 502 : 200,
    durationMs: i === 20 ? null : (i + 1) * 10,
    clientIp: "203.0.113.9",
    userId: null,
    hostname: null,
    attrs: null,
  }));

const scrape = (seconds: number, served: number) => [
  {
    ts: ago(seconds),
    service: NAMES.api,
    name: "process_start_time_seconds",
    labelsHash: "e2e1540000000000",
    value: 1_787_000_000,
  },
  {
    ts: ago(seconds),
    service: NAMES.api,
    name: "http_requests_total",
    labels: { route: "/a", method: "GET", status_code: "200" },
    labelsHash: "e2e1540000000001",
    value: served,
  },
];

beforeAll(async () => {
  process.env.IKNOS_CASTELLUM_TOKEN = TOKEN;
  app = await buildTestApp();
  prisma = app.get(PrismaService);
  await clean();

  const row = (name: string) => ({ name, pm2Name: name, host: HOST });
  await prisma.service.createMany({
    data: [
      row(NAMES.api),
      row(NAMES.down),
      { ...row(NAMES.site), logGlob: LOG },
      { ...row(NAMES.quiet), hosts: "quiet.example.net" },
      { ...row(NAMES.unread), logGlob: "/e2e/never-read.log" },
      row(NAMES.bare),
      { ...row(NAMES.paused), hosts: "paused.example.net", enabled: false },
    ],
  });
  await prisma.healthCheck.createMany({
    data: [
      { service: NAMES.down, ts: ago(50), ok: true, httpStatus: 200 },
      { service: NAMES.down, ts: ago(20), ok: false, error: "connect ECONNREFUSED 127.0.0.1:9" },
      { service: NAMES.site, ts: ago(300), ok: false },
      { service: NAMES.site, ts: ago(20), ok: true, httpStatus: 200 },
    ],
  });
  await prisma.metricSample.createMany({
    data: [500, 400, 300, 200, 100, 20].flatMap((seconds, i) => scrape(seconds, i * 100)),
  });
  await persistBatch(prisma, accessLines(NAMES.site), [
    { host: HOST, filePath: LOG, dev: 1n, inode: 1n, byteOffset: 1n },
  ]);
});

afterAll(async () => {
  if (prisma) await clean();
  await app?.close();
  if (savedToken === undefined) delete process.env.IKNOS_CASTELLUM_TOKEN;
  else process.env.IKNOS_CASTELLUM_TOKEN = savedToken;
});

const get = () => request(app.getHttpServer()).get("/api/castellum/services");

describe("GET /api/castellum/services", () => {
  it("is closed without its token", async () => {
    await get().expect(401);
    await get().set("Authorization", "Bearer nope").expect(401);
  });

  it("answers every service, and null for what is not known", async () => {
    const { body } = await get().set("Authorization", `Bearer ${TOKEN}`).expect(200);
    const { services } = body as ServiceStates;
    const of = (name: string) => services.find((service) => service.name === name) as ServiceState;
    const none = { requestsPerMinute: null, errorRate: null, p95Ms: null };

    // 500 requests in the 480 seconds between the first scrape and the last.
    expect(of(NAMES.api)).toMatchObject({ status: "up", checkedAt: ago(20).toISOString(), errorRate: 0, p95Ms: null });
    expect(of(NAMES.api).requestsPerMinute).toBeCloseTo(62.5, 1);

    expect(of(NAMES.down)).toEqual({ name: NAMES.down, status: "down", checkedAt: ago(20).toISOString(), ...none });
    expect(of(NAMES.site)).toMatchObject({ status: "up", requestsPerMinute: 2.1, p95Ms: 190 });
    expect(of(NAMES.site).errorRate).toBeCloseTo(2 / 21, 6);

    const unknown = { status: "unknown", checkedAt: null };
    expect(of(NAMES.quiet)).toEqual({ name: NAMES.quiet, ...unknown, ...none, requestsPerMinute: 0 });
    for (const name of [NAMES.unread, NAMES.bare, NAMES.paused]) {
      expect(of(name)).toEqual({ name, ...unknown, ...none });
    }
  });

  it("lets out no host, address, path or error text", async () => {
    const { body, text } = await get().set("Authorization", `Bearer ${TOKEN}`).expect(200);
    expect(Object.keys(body).sort()).toEqual(["at", "services"]);
    for (const service of (body as ServiceStates).services) expect(Object.keys(service).sort()).toEqual(KEYS);
    expect(text).not.toMatch(/127\.0\.0\.1|203\.0\.113|secret-path|ECONNREFUSED|example\.net|\/e2e\//);
    expect(text).not.toContain(`"${HOST}"`);
  });
});

describe("GET /api/castellum/services/:service/series", () => {
  const read = (name: string) =>
    request(app.getHttpServer())
      .get(`/api/castellum/services/${name}/series?days=1`)
      .set("Authorization", `Bearer ${TOKEN}`);

  it("counts a site's lines by interval, and leaves the time nobody watched unknown", async () => {
    const { body } = await read(NAMES.site).expect(200);
    const { bucketMs, points } = body as ServiceSeries;
    const requests = points.reduce((sum, { requestsPerMinute }) => sum + (requestsPerMinute ?? 0), 0);
    expect(points).toHaveLength(48);
    expect(requests * (bucketMs / 60_000)).toBeCloseTo(21, 0);
    expect(points[0]).toMatchObject({ requestsPerMinute: null, errorRate: null, p95Ms: null });
    expect(points.at(-1)).toMatchObject({ p95Ms: 190 });
  });

  it("reads an app's own counters, has no point for what nobody counts, and does not know every name", async () => {
    const api = (await read(NAMES.api).expect(200)).body as ServiceSeries;
    expect(api.points.some(({ requestsPerMinute }) => requestsPerMinute !== null)).toBe(true);
    expect(((await read(NAMES.bare).expect(200)).body as ServiceSeries).points).toEqual([]);
    await read(NAMES.paused).expect(404);
    await read("nobody").expect(404);
  });
});
