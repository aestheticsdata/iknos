import { describe, expect, it } from "vitest";
import { EVENT_ID_BYTES, fileEventId, httpEventId } from "./event-id";

const at = { host: "ks-b", dev: 2049n, inode: 1_234_567n, start: 40_960n };

describe("fileEventId", () => {
  it("gives the same id for the same line read twice", () => {
    expect(fileEventId(at).equals(fileEventId({ ...at }))).toBe(true);
    expect(fileEventId(at)).toHaveLength(EVENT_ID_BYTES);
  });

  it("gives a rotated file's identical line a different id: the inode changed", () => {
    expect(fileEventId(at).equals(fileEventId({ ...at, inode: at.inode + 1n }))).toBe(false);
  });

  it("tells two lines of one file apart by where they start", () => {
    expect(fileEventId(at).equals(fileEventId({ ...at, start: at.start + 1n }))).toBe(false);
  });

  it("tells two hosts apart at the same device, inode and offset (IKN-122)", () => {
    expect(fileEventId(at).equals(fileEventId({ ...at, host: "ks-5-canada" }))).toBe(false);
  });
});

describe("httpEventId", () => {
  it("is stable for a client-supplied event.id, per service", () => {
    expect(httpEventId("landing-page", "e-1").equals(httpEventId("landing-page", "e-1"))).toBe(true);
    expect(httpEventId("landing-page", "e-1").equals(httpEventId("pfa-front", "e-1"))).toBe(false);
  });

  it("is random without one", () => {
    expect(httpEventId("landing-page", null).equals(httpEventId("landing-page", null))).toBe(false);
  });
});
