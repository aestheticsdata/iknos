import { JSON_TOKEN } from "@lib/interfaces/jsonTokenTypes";
import { jsonTokens } from "@lib/jsonTokens";

import type { JsonBlockProps } from "@components/logs/detail/interfaces/detailTypes";
import type { JsonTokenKind } from "@lib/interfaces/jsonTokenTypes";

const INK: Record<JsonTokenKind, string> = {
  [JSON_TOKEN.key]: "text-cyan-300",
  [JSON_TOKEN.string]: "text-emerald-300",
  [JSON_TOKEN.number]: "text-amber-300",
  [JSON_TOKEN.literal]: "text-pink-400",
  [JSON_TOKEN.punct]: "text-slate-500",
};

/**
 * The event as the API returned it, coloured (IKN-129). Its `ts` stays UTC whatever zone the list
 * shows: this is what `jq` will read, not a paraphrase of it.
 */
export const JsonBlock = ({ value }: JsonBlockProps) => (
  <pre
    className="ik-scroll-x max-h-80 overflow-auto rounded-lg border border-ink-800 bg-ink-900 p-3 font-mono text-micro leading-relaxed"
    data-testid="detail-raw"
  >
    {jsonTokens(value)
      // Runs are positional and the text never reorders: the offset is the identity.
      .map((token, i) => ({ ...token, slot: `t${i}` }))
      .map((token) => (
        <span
          key={token.slot}
          className={INK[token.kind]}
        >
          {token.text}
        </span>
      ))}
  </pre>
);
