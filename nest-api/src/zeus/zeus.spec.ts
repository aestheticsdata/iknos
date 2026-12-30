import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CronRuns } from "./cron-runs";
import { errorCode } from "./error-code";
import { ExternalCalls, FAILURE_REPORTS_PER_MINUTE } from "./external-calls";
import { ZeusClient } from "./zeus-client";
import { CRON_STATUS, EXTERNAL_API, ZEUS_ENDPOINT } from "./zeus-names";

const settings = { zeusIngestUrl: "https://zeus.test/api/cron-runs", zeusIngestToken: "token", zeusAppName: "iknos" };
const NOW = "2026-12-30T10:00:00.000Z";
const request = vi.fn<typeof fetch>();
const warn = vi.spyOn(Logger.prototype, "warn");

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
  vi.stubGlobal("fetch", request);
  request.mockReset().mockImplementation(async () => new Response(null, { status: 202 }));
  warn.mockReset().mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const sent = () => request.mock.calls.map(([url, init]) => [String(url), JSON.parse(String(init?.body))]);

describe("ZeusClient", () => {
  it("sends each kind of report to its own address, with the app's name and the token", async () => {
    const zeus = new ZeusClient(settings);
    await zeus.send(ZEUS_ENDPOINT.cronRuns, { cron: "a-job" });
    await zeus.send(ZEUS_ENDPOINT.callRollups, { api: "spira" });
    await zeus.send(ZEUS_ENDPOINT.callFailures, { api: "spira" });
    expect(sent()).toEqual([
      ["https://zeus.test/api/cron-runs", { app: "iknos", cron: "a-job" }],
      ["https://zeus.test/api/external-call-rollups", { app: "iknos", api: "spira" }],
      ["https://zeus.test/api/external-call-failures", { app: "iknos", api: "spira" }],
    ]);
    expect(request.mock.calls[0][1]?.headers).toMatchObject({ authorization: "Bearer token" });
  });

  it.each(["zeusIngestUrl", "zeusIngestToken"])("sends nothing without %s", async (name) => {
    await new ZeusClient({ ...settings, [name]: null }).send(ZEUS_ENDPOINT.cronRuns, {});
    expect(request).not.toHaveBeenCalled();
  });

  it("never throws, and says once per breakdown that Zeus takes nothing", async () => {
    const zeus = new ZeusClient(settings);
    const refuse = () => request.mockResolvedValueOnce(new Response(null, { status: 401 }));
    request.mockRejectedValueOnce(new TypeError("fetch failed"));
    refuse();
    await zeus.send(ZEUS_ENDPOINT.cronRuns, {});
    await zeus.send(ZEUS_ENDPOINT.cronRuns, {});
    expect(warn).toHaveBeenCalledExactlyOnceWith("Zeus takes no report: cron-runs did not answer (TypeError)");
    await zeus.send(ZEUS_ENDPOINT.cronRuns, {});
    refuse();
    await zeus.send(ZEUS_ENDPOINT.cronRuns, {});
    expect(warn).toHaveBeenLastCalledWith("Zeus takes no report: cron-runs answered 401");
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("errorCode", () => {
  it("gives the network's code or the error's name, never the message", () => {
    const refused = Object.assign(new Error("connect ECONNREFUSED 10.0.0.1:443"), { code: "ECONNREFUSED" });
    expect(errorCode(new TypeError("fetch failed", { cause: refused }))).toBe("ECONNREFUSED");
    expect(errorCode(new DOMException("The operation timed out", "TimeoutError"))).toBe("TimeoutError");
    expect(errorCode("10.0.0.1 is down")).toBe("unknown");
  });
});

describe("CronRuns", () => {
  const job = { cron: "a-job", schedule: "7 * * * *" };

  it("reports the outcome, when the run started and how long it took", async () => {
    await new CronRuns(new ZeusClient(settings)).run(job, async () => {
      vi.advanceTimersByTime(1200);
      return { status: CRON_STATUS.ok, summary: "3 done" };
    });
    expect(sent()).toEqual([
      [
        "https://zeus.test/api/cron-runs",
        { app: "iknos", ...job, status: "ok", summary: "3 done", startedAt: NOW, durationMs: 1200 },
      ],
    ]);
  });

  it("reports an error as failed, without its message, and gives it back unchanged", async () => {
    const error = new RangeError("someone@example.com");
    const runs = new CronRuns(new ZeusClient(settings));
    await expect(runs.run(job, () => Promise.reject(error))).rejects.toBe(error);
    expect(sent()[0][1]).toMatchObject({ status: "failed", summary: "RangeError" });
  });

  it("does not wait for Zeus", async () => {
    request.mockReturnValue(new Promise(() => undefined));
    const done = new CronRuns(new ZeusClient(settings)).run(job, async () => ({ status: "ok", summary: "" }));
    await expect(done).resolves.toBeUndefined();
  });
});

describe("ExternalCalls", () => {
  const call = (failure: string | null) => ({ api: EXTERNAL_API.spira, startedAt: new Date(), failure });

  it("tells a failure at once, and sends the count of all calls every five minutes", async () => {
    const calls = new ExternalCalls(new ZeusClient(settings));
    calls.onApplicationBootstrap();
    calls.record({ ...call(null), startedAt: new Date(Date.now() - 300) });
    expect(request).not.toHaveBeenCalled();
    calls.record({ ...call("HTTP 502"), startedAt: new Date(Date.now() - 100) });
    expect(sent()).toEqual([
      [
        "https://zeus.test/api/external-call-failures",
        { app: "iknos", api: "spira", occurredAt: "2026-12-30T09:59:59.900Z", durationMs: 100, summary: "HTTP 502" },
      ],
    ]);

    request.mockClear();
    // Ten minutes: the second window had no call, so it sends nothing.
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    const window = { windowStart: NOW, windowEnd: "2026-12-30T10:05:00.000Z" };
    const count = { totalCalls: 2, failedCalls: 1, avgDurationMs: 200, maxDurationMs: 300 };
    expect(sent()).toEqual([
      ["https://zeus.test/api/external-call-rollups", { app: "iknos", api: "spira", ...window, ...count }],
    ]);
    await calls.onApplicationShutdown();
  });

  it("caps the failures reported in a minute, and still counts them all", async () => {
    const calls = new ExternalCalls(new ZeusClient(settings));
    for (let i = 0; i < 100; i += 1) calls.record(call("HTTP 502"));
    expect(request).toHaveBeenCalledTimes(FAILURE_REPORTS_PER_MINUTE);
    vi.advanceTimersByTime(60_000);
    calls.record(call("HTTP 502"));
    expect(request).toHaveBeenCalledTimes(FAILURE_REPORTS_PER_MINUTE + 1);

    request.mockClear();
    await calls.onApplicationShutdown();
    expect(sent()).toHaveLength(1);
    expect(sent()[0][1]).toMatchObject({ totalCalls: 101, failedCalls: 101 });
  });
});
