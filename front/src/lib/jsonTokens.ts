import { JSON_TOKEN } from "@lib/interfaces/jsonTokenTypes";

import type { JsonToken } from "@lib/interfaces/jsonTokenTypes";

/**
 * Pretty-printed JSON as coloured runs (IKN-129, the detail panel's ECS block): keys, strings,
 * numbers, literals, and the punctuation between them. A lexer over `JSON.stringify`'s own output,
 * so it never meets malformed input; joined back, the runs are exactly that output.
 */
const PATTERN = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g;

export const jsonTokens = (value: unknown): JsonToken[] => {
  const text = JSON.stringify(value, null, 2) ?? "";
  const tokens: JsonToken[] = [];
  let last = 0;
  for (const match of text.matchAll(PATTERN)) {
    const at = match.index ?? 0;
    if (at > last) tokens.push({ kind: JSON_TOKEN.punct, text: text.slice(last, at) });
    const [whole, string, colon, number, literal] = match;
    if (string !== undefined) {
      tokens.push({ kind: colon ? JSON_TOKEN.key : JSON_TOKEN.string, text: string });
      if (colon) tokens.push({ kind: JSON_TOKEN.punct, text: colon });
    } else if (number !== undefined) {
      tokens.push({ kind: JSON_TOKEN.number, text: number });
    } else if (literal !== undefined) {
      tokens.push({ kind: JSON_TOKEN.literal, text: literal });
    }
    last = at + whole.length;
  }
  if (last < text.length) tokens.push({ kind: JSON_TOKEN.punct, text: text.slice(last) });
  return tokens;
};
