import type { Tone } from "@lib/interfaces/toneTypes";

/** The five tones a badge, dot or value can carry. */
export const TONE = { ok: "ok", warn: "warn", error: "error", info: "info", neutral: "neutral" } as const;

/** Tone → text ink. Each one clears AA on the ink-900 ground; `pnpm run contrast` holds it there. */
export const TONE_TEXT: Record<Tone, string> = {
  [TONE.ok]: "text-cyan-400",
  [TONE.warn]: "text-amber-300",
  [TONE.error]: "text-red-300",
  [TONE.info]: "text-sky-300",
  [TONE.neutral]: "text-slate-400",
};

/** Tone → fill, for dots and bars. A fill is not text and is not held to 4.5:1. */
export const TONE_FILL: Record<Tone, string> = {
  [TONE.ok]: "bg-cyan-500",
  [TONE.warn]: "bg-amber-500",
  [TONE.error]: "bg-red-500",
  [TONE.info]: "bg-sky-500",
  [TONE.neutral]: "bg-slate-500",
};

/** Tone → a theme D chip on shadcn's `Badge`: border, ground and text in one hue. */
export const TONE_CHIP: Record<Tone, string> = {
  [TONE.ok]: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
  [TONE.warn]: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  [TONE.error]: "border-red-500/30 bg-red-500/10 text-red-300",
  [TONE.info]: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  [TONE.neutral]: "border-slate-700 bg-ink-850 text-slate-400",
};

/** The geometry of a tone chip: small, mono, uppercase — the label of a state, not a button. */
export const TONE_BADGE = "rounded-md px-1.5 py-0.5 font-mono text-micro uppercase";

/** Tone → the colour value itself, for a chart mark that is painted by `style` rather than a class. */
export const TONE_COLOR: Record<Tone, string> = {
  [TONE.ok]: "var(--color-cyan-500)",
  [TONE.warn]: "var(--color-amber-500)",
  [TONE.error]: "var(--color-red-500)",
  [TONE.info]: "var(--color-sky-500)",
  [TONE.neutral]: "var(--color-slate-500)",
};
