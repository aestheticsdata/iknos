import type { TONE } from "@lib/toneInk";

/** What a badge, dot or value can mean: `ok` is the accent, the rest are the usual states. */
export type Tone = (typeof TONE)[keyof typeof TONE];
