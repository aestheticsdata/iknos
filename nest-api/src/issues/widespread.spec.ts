import { describe, expect, it } from "vitest";
import { mostWidespread } from "./widespread";

import type { WidespreadCandidate } from "./interfaces/issueTypes";

const issue = (over: Partial<WidespreadCandidate>): WidespreadCandidate => ({
  fingerprint: "f",
  service: "pfa-nest-api",
  type: "TimeoutError",
  message: "pool timeout after 8000ms",
  eventCount: 1,
  ...over,
});

describe("mostWidespread", () => {
  it("groups on type and normalised message across services, and names the busiest issue", () => {
    const widest = mostWidespread([
      issue({ fingerprint: "a", service: "pfa-nest-api", eventCount: 3 }),
      issue({ fingerprint: "b", service: "bkmk-nest-api", message: "pool timeout after 8001ms", eventCount: 9 }),
      issue({ fingerprint: "c", service: "zeus-nest-api", type: "TypeError", message: "x is undefined" }),
    ]);
    expect(widest).toEqual({
      type: "TimeoutError",
      message: "pool timeout after 8001ms",
      services: ["bkmk-nest-api", "pfa-nest-api"],
      fingerprint: "b",
    });
  });

  it("prefers more services, then more events", () => {
    const widest = mostWidespread([
      issue({ fingerprint: "a", service: "s1", type: "A", eventCount: 100 }),
      issue({ fingerprint: "b", service: "s2", type: "A", eventCount: 100 }),
      issue({ fingerprint: "c", service: "s1", type: "B" }),
      issue({ fingerprint: "d", service: "s2", type: "B" }),
      issue({ fingerprint: "e", service: "s3", type: "B" }),
    ]);
    expect(widest?.type).toBe("B");
  });

  it("answers null when no error spans two services", () => {
    expect(mostWidespread([issue({ service: "s1" }), issue({ service: "s1", fingerprint: "g" })])).toBeNull();
    expect(mostWidespread([])).toBeNull();
  });
});
