import { describe, expect, it } from "vitest";
import { servicePagePath } from "./routes";

describe("servicePagePath", () => {
  it("keeps the range, sets the service and drops the previous page's tab", () => {
    expect(servicePagePath(new URLSearchParams("range=24h&tab=rules&service=old"), "pfa-nest-api")).toBe(
      "/service?range=24h&service=pfa-nest-api",
    );
  });
});
