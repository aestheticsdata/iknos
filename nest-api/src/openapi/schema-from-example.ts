import type { ExampleSchema, SchemaObject } from "./interfaces/openapiTypes";

/**
 * A JSON Schema read off an example typed with its contract (`src/contracts/`). The contracts are
 * TypeScript types and do not exist at runtime; an example typed `LogRow` does, and `tsc` fails the
 * day a field is added to `LogRow` and not to its example. That is what keeps these schemas from
 * drifting, instead of a second hand-written copy of every field.
 */
export function schemaFromExample<T extends object>(spec: ExampleSchema<T>): SchemaObject {
  return valueSchema(spec.example, new Set(spec.nullable.map(String)));
}

function valueSchema(value: unknown, nullable: Set<string> = new Set()): SchemaObject {
  if (Array.isArray(value)) return { type: "array", items: value.length > 0 ? valueSchema(value[0]) : {} };
  if (value === null) return { nullable: true };
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return {
      type: "object",
      required: entries.map(([key]) => key),
      properties: Object.fromEntries(
        entries.map(([key, v]) => [key, { ...valueSchema(v), ...(nullable.has(key) ? { nullable: true } : {}) }]),
      ),
    };
  }
  if (typeof value === "number") return { type: Number.isInteger(value) ? "integer" : "number", example: value };
  if (typeof value === "boolean") return { type: "boolean", example: value };
  return { type: "string", example: value };
}
