import { describe, expect, it } from "vitest";
import { isTransientError, retryDelayMs } from "./retry";

describe("isTransientError", () => {
  it("knows a database that cannot be reached, however it is wrapped", () => {
    expect(isTransientError(Object.assign(new Error("Can't reach database server"), { code: "P1001" }))).toBe(true);
    expect(isTransientError(Object.assign(new Error("x"), { cause: { code: "ECONNREFUSED" } }))).toBe(true);
    expect(isTransientError({ meta: { driverAdapterError: { cause: { kind: "TooManyConnections" } } } })).toBe(true);
    expect(isTransientError(new Error("pool timeout: failed to retrieve a connection"))).toBe(true);
  });

  it("does not call a refused record transient", () => {
    expect(isTransientError(Object.assign(new Error("Data too long for column"), { code: "P2000" }))).toBe(false);
    expect(isTransientError(new Error("Table has no partition for value 740000"))).toBe(false);
    expect(isTransientError("a string")).toBe(false);
  });
});

describe("retryDelayMs", () => {
  it("doubles from one second up to thirty", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 50].map(retryDelayMs)).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000,
    ]);
  });
});
