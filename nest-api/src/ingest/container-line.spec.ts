import { describe, expect, it } from "vitest";
import { readContainers, readStampedLine, recentCursors } from "./container-line";

const ID = "be70c7f736e996498ee0abef5cd5d9c79884e8bdffc53aa9d6893c56b03526c6";
const STAMP = "2026-12-25T14:08:36.837000001Z";

describe("readStampedLine", () => {
  it("separates Docker's stamp from the line", () => {
    expect(readStampedLine(`${STAMP} {"message":"a b"}`)).toEqual({ stamp: STAMP, text: '{"message":"a b"}' });
    expect(readStampedLine(`${STAMP} `)).toEqual({ stamp: STAMP, text: "" });
  });

  it("refuses what the docker command says itself", () => {
    expect(readStampedLine("Error response from daemon: No such container")).toBeNull();
  });
});

describe("readContainers", () => {
  it("names a service after its project", () => {
    expect(readContainers(`${ID}\tcartwell\torders\n`)).toEqual([{ id: ID, service: "cartwell-orders" }]);
  });

  it("leaves out what could not be a file name, and empty lines", () => {
    expect(readContainers(`${ID}\t../etc\torders\n${ID}\tcartwell\t\n\n`)).toEqual([]);
  });
});

describe("recentCursors", () => {
  it("forgets a container silent for a week", () => {
    const now = Date.parse("2026-12-25T15:00:00Z");
    const cursors = { recent: STAMP, old: "2026-12-10T00:00:00.000000000Z" };
    expect(recentCursors(cursors, now)).toEqual({ recent: STAMP });
  });
});
