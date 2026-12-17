import { describe, expect, it } from "vitest";
import { schemaFromExample } from "./schema-from-example";

type Row = { id: string; count: number; ratio: number; ok: boolean; note: string | null; tags: string[] };

describe("schemaFromExample", () => {
  it("reads types, examples, required keys and nullable keys off a typed example", () => {
    const schema = schemaFromExample<Row>({
      example: { id: "a", count: 3, ratio: 0.5, ok: true, note: "n", tags: ["x"] },
      nullable: ["note"],
    });
    expect(schema.required).toEqual(["id", "count", "ratio", "ok", "note", "tags"]);
    expect(schema.properties).toMatchObject({
      id: { type: "string", example: "a" },
      count: { type: "integer" },
      ratio: { type: "number" },
      ok: { type: "boolean" },
      note: { type: "string", nullable: true },
      tags: { type: "array", items: { type: "string" } },
    });
  });

  it("nests objects and arrays of objects", () => {
    const schema = schemaFromExample({ example: { rows: [{ a: 1 }], meta: { tookMs: 2 } }, nullable: [] });
    expect(schema.properties?.rows).toMatchObject({ type: "array", items: { type: "object", required: ["a"] } });
    expect(schema.properties?.meta).toMatchObject({ type: "object", properties: { tookMs: { type: "integer" } } });
  });
});
