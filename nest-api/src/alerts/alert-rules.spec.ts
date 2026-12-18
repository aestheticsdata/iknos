import { describe, expect, it } from "vitest";
import { ruleRows } from "./alert-rules";
import { healthDown } from "./rules/health-down";
import { noLogs } from "./rules/no-logs";

describe("ruleRows", () => {
  it("keeps every rule in order and joins its activity", () => {
    const rows = ruleRows(
      [healthDown, noLogs],
      [{ ruleKey: "no_logs", services: "bkmk-nest-api,pfa-nest-api", lastFiredAt: new Date(0), firing: 1n }],
    );
    expect(rows.map((row) => row.key)).toEqual(["health_down", "no_logs"]);
    expect(rows[0]).toMatchObject({ services: [], lastFiredAt: null, firing: 0 });
    expect(rows[1]).toMatchObject({
      services: ["bkmk-nest-api", "pfa-nest-api"],
      lastFiredAt: new Date(0).toISOString(),
      firing: 1,
    });
  });
});
