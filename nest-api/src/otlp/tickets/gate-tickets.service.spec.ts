import { TICKETING_BLOCK } from "@contracts/ai-runs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GateTicketsService } from "./gate-tickets.service";

import type { FailurePattern } from "@contracts/ai-runs";
import type { PrismaService } from "@db/prisma.service";
import type { ExternalCalls } from "@src/zeus/external-calls";

/** The two tables the service touches, in memory. */
function fakePrisma(project: string | null) {
  const links: Array<{ service: string; gate: string; step: string | null; issue: string }> = [];
  return {
    links,
    prisma: {
      service: { findUnique: async () => ({ spiraProject: project }) },
      gateTicket: {
        findMany: async ({ where }: { where: { service: string } }) => links.filter((l) => l.service === where.service),
        findUnique: async ({ where }: { where: { service_gate: { service: string; gate: string } } }) =>
          links.find((l) => l.service === where.service_gate.service && l.gate === where.service_gate.gate) ?? null,
        create: async ({ data }: { data: (typeof links)[number] }) => {
          links.push(data);
          return data;
        },
      },
    } as unknown as PrismaService,
  };
}

const PATTERN: FailurePattern = {
  step: "spec",
  gate: "spec-testable",
  gateLabel: "Testable criteria",
  failures: 5,
  previous: 1,
  ticket: null,
};

const REQUEST = {
  service: "opifex-front",
  gate: "spec-testable",
  gateLabel: "Testable criteria",
  step: "spec",
  failures: 5,
  previous: 1,
  from: "2026-11-05T00:00:00.000Z",
  to: "2026-11-12T00:00:00.000Z",
};

const BASE_ENV = { ...process.env };

const record = vi.fn<ExternalCalls["record"]>();
const calls = { record } as unknown as ExternalCalls;

describe("GateTicketsService", () => {
  beforeEach(() => {
    record.mockReset();
    process.env.IKNOS_SPIRA_URL = "https://spira.test";
  });
  afterEach(() => {
    process.env = { ...BASE_ENV };
    vi.unstubAllGlobals();
  });

  it("offers nothing to create without a token, and says why", async () => {
    delete process.env.IKNOS_SPIRA_TOKEN;
    const { prisma } = fakePrisma("OPI");
    const service = new GateTicketsService(prisma, calls);

    expect(await service.ticketing("opifex-front")).toEqual({ project: "OPI", blocked: TICKETING_BLOCK.notConfigured });
    await expect(service.create(REQUEST)).rejects.toThrow(/not configured/);
  });

  it("files the pattern in the service's project once, and reads its state back", async () => {
    process.env.IKNOS_SPIRA_TOKEN = "spira_test_token_0123456789";
    const requests: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      requests.push({ url, init });
      return new Response(JSON.stringify({ identifier: "OPI-42", state: { name: "Todo" } }), { status: 200 });
    });
    const { prisma, links } = fakePrisma("OPI");
    const service = new GateTicketsService(prisma, calls);

    const ticket = await service.create(REQUEST);
    expect(ticket).toEqual({ issue: "OPI-42", state: "Todo", url: "https://spira.test/issue/OPI-42" });
    expect(requests[0].url).toBe("https://spira.test/api/issues");
    expect(JSON.parse(String(requests[0].init.body))).toMatchObject({ projectKey: "OPI" });
    expect(links).toHaveLength(1);

    await service.create(REQUEST);
    expect(links).toHaveLength(1);

    const [attached] = await service.attach("opifex-front", [PATTERN]);
    expect(attached.ticket?.issue).toBe("OPI-42");
  });

  it("keeps a link whose state Spira cannot give", async () => {
    process.env.IKNOS_SPIRA_TOKEN = "spira_test_token_0123456789";
    vi.stubGlobal("fetch", async () => new Response("down", { status: 502 }));
    const { prisma, links } = fakePrisma("OPI");
    links.push({ service: "opifex-front", gate: "spec-testable", step: "spec", issue: "OPI-7" });

    const [attached] = await new GateTicketsService(prisma, calls).attach("opifex-front", [PATTERN]);
    expect(attached.ticket).toEqual({ issue: "OPI-7", state: null, url: "https://spira.test/issue/OPI-7" });
  });

  it.each([
    ["HTTP 502", async () => new Response("down", { status: 502 })],
    ["TimeoutError", async () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    // The ticket was deleted in Spira: an answer, not a failure.
    [null, async () => new Response("", { status: 404 })],
  ])("counts a state it cannot read for Zeus, as %s (IKN-157)", async (failure, answer) => {
    process.env.IKNOS_SPIRA_TOKEN = "spira_test_token_0123456789";
    vi.stubGlobal("fetch", answer);
    const { prisma, links } = fakePrisma("OPI");
    links.push({ service: "opifex-front", gate: "spec-testable", step: "spec", issue: "OPI-7" });

    await new GateTicketsService(prisma, calls).attach("opifex-front", [PATTERN]);
    expect(record).toHaveBeenCalledExactlyOnceWith({ api: "spira", startedAt: expect.any(Date), failure });
  });

  it("counts a ticket Spira refuses to file as a failure, 404 included", async () => {
    process.env.IKNOS_SPIRA_TOKEN = "spira_test_token_0123456789";
    vi.stubGlobal("fetch", async () => new Response("no such project", { status: 404 }));

    await expect(new GateTicketsService(fakePrisma("OPI").prisma, calls).create(REQUEST)).rejects.toThrow(/404/);
    expect(record).toHaveBeenCalledExactlyOnceWith({
      api: "spira",
      startedAt: expect.any(Date),
      failure: "HTTP 404",
    });
  });

  it("blocks a service with no project", async () => {
    process.env.IKNOS_SPIRA_TOKEN = "spira_test_token_0123456789";
    const { prisma } = fakePrisma(null);
    expect((await new GateTicketsService(prisma, calls).ticketing("fathom-front")).blocked).toBe(
      TICKETING_BLOCK.noProject,
    );
  });
});
