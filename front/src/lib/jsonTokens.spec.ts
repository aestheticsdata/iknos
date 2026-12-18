import { JSON_TOKEN } from "@lib/interfaces/jsonTokenTypes";
import { jsonTokens } from "@lib/jsonTokens";
import { describe, expect, it } from "vitest";

describe("jsonTokens", () => {
  const value = { "log.level": "error", "http.response.status_code": 503, ok: false, trace: null };
  const tokens = jsonTokens(value);

  it("joins back to the pretty-printed text", () => {
    expect(tokens.map((t) => t.text).join("")).toBe(JSON.stringify(value, null, 2));
  });

  it("tells keys from string values, and numbers and literals apart", () => {
    const kinds = (kind: string) => tokens.filter((t) => t.kind === kind).map((t) => t.text);
    expect(kinds(JSON_TOKEN.key)).toEqual(['"log.level"', '"http.response.status_code"', '"ok"', '"trace"']);
    expect(kinds(JSON_TOKEN.string)).toEqual(['"error"']);
    expect(kinds(JSON_TOKEN.number)).toEqual(["503"]);
    expect(kinds(JSON_TOKEN.literal)).toEqual(["false", "null"]);
  });

  it("keeps a quote escaped inside a string", () => {
    const value = jsonTokens({ m: 'say "hi"' }).find((t) => t.kind === JSON_TOKEN.string);
    expect(value).toEqual({ kind: JSON_TOKEN.string, text: '"say \\"hi\\""' });
  });
});
