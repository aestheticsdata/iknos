import { normaliseMessage } from "@src/issues/fingerprint";
import { escapeLike } from "./log-query";

/** The placeholders `normaliseMessage` leaves where a number, a hex id or a UUID was. */
const PLACEHOLDER = /<uuid>|<hex>|<n>/g;

/**
 * Past this many characters the pattern stops and matches anything after: two lines that agree on
 * their first 200 normalised characters are the same message, and a `LIKE` over a 4 KB stack trace
 * would cost more than it tells.
 */
export const PATTERN_PREFIX = 200;

/**
 * A `LIKE` pattern matching every message that normalises to the same text as `message` (IKN-129)
 * — the issue fingerprint's own normalisation, so "same message" in the log panel and "same issue"
 * agree on which lines are alike. The literal parts are escaped; each placeholder becomes `%`.
 */
export function likePatternOf(message: string): string {
  const normalised = normaliseMessage(message);
  const head = normalised.length > PATTERN_PREFIX ? normalised.slice(0, PATTERN_PREFIX) : normalised;
  // A placeholder cut in half by the prefix would be matched literally: drop the partial tag.
  const clean = head.replace(/<[a-z]*$/, "");
  const parts = clean.split(PLACEHOLDER).map(escapeLike);
  const pattern = parts.join("%") + (normalised.length > PATTERN_PREFIX ? "%" : "");
  return pattern.replace(/%{2,}/g, "%");
}
