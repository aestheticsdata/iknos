/** What a run of pretty-printed JSON is, for its colour (IKN-129). */
export const JSON_TOKEN = {
  key: "key",
  string: "string",
  number: "number",
  literal: "literal",
  punct: "punct",
} as const;

export type JsonTokenKind = (typeof JSON_TOKEN)[keyof typeof JSON_TOKEN];

export type JsonToken = {
  kind: JsonTokenKind;
  text: string;
};
