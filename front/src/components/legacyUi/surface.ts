/**
 * The two surfaces, and the classes each one resolves to — §3.1 and §3.2.
 *
 * Every primitive that can appear on both takes a `surface` and looks its colours up here. That is
 * the whole point of two ramps: on the light theme a state colour legible on the chassis is not
 * legible on a card, so the component is told which ground it is standing on rather than guessing.
 * The work ramp is dark by default and light under `data-theme="light"`; the classes are the same
 * in both, only the token values change (`styles/tokens/light.css`).
 *
 * **Written out, never interpolated.** `bg-${surface}-surface` produces a class Tailwind's scanner
 * cannot see, so it is never emitted and the element renders unstyled — the failure looks like a
 * broken component rather than a missing class. Full literals are the cost of that not happening.
 */

export type Surface = "chassis" | "work";

/** The four things a badge, dot or value can mean. `ok` is the accent — brand and health share a hue but not a token. */
export type Tone = "ok" | "warn" | "error" | "info" | "neutral";

export const SURFACE_BG: Record<Surface, string> = {
  chassis: "bg-ink-900",
  work: "bg-ink-900",
};

export const SURFACE_INSET_BG: Record<Surface, string> = {
  chassis: "bg-ink-950",
  work: "bg-ink-950",
};

export const SURFACE_BORDER: Record<Surface, string> = {
  chassis: "border-ink-800",
  work: "border-ink-800",
};

export const SURFACE_BORDER_STRONG: Record<Surface, string> = {
  chassis: "border-ink-700",
  work: "border-ink-700",
};

export const SURFACE_TEXT: Record<Surface, string> = {
  chassis: "text-slate-100",
  work: "text-slate-100",
};

export const SURFACE_TEXT_MUTED: Record<Surface, string> = {
  chassis: "text-slate-400",
  work: "text-slate-400",
};

export const SURFACE_TEXT_DIM: Record<Surface, string> = {
  chassis: "text-slate-500",
  work: "text-slate-500",
};

/** Tone → text colour, per surface. Both halves clear AA as text; `pnpm run contrast` enforces it. */
export const TONE_TEXT: Record<Surface, Record<Tone, string>> = {
  chassis: {
    ok: "text-cyan-400",
    warn: "text-amber-300",
    error: "text-red-300",
    info: "text-sky-300",
    neutral: "text-slate-400",
  },
  work: {
    ok: "text-cyan-400",
    warn: "text-amber-300",
    error: "text-red-300",
    info: "text-sky-300",
    neutral: "text-slate-400",
  },
};

/** Tone → fill, for dots and the badge's left rule. Fills are not text and are not held to 4.5:1. */
export const TONE_FILL: Record<Surface, Record<Tone, string>> = {
  chassis: {
    ok: "bg-cyan-500",
    warn: "bg-amber-500",
    error: "bg-red-500",
    info: "bg-sky-500",
    neutral: "bg-slate-500",
  },
  work: {
    ok: "bg-cyan-500",
    warn: "bg-amber-500",
    error: "bg-red-500",
    info: "bg-sky-500",
    neutral: "bg-slate-500",
  },
};

/**
 * The scrollbar, per surface — `styles/utilities.css`.
 *
 * A scroller is told which ground it is on for the same reason a badge is: the thumb is the
 * surface's own border ink, and the dark ramp's on a light card is a slate bar across a pale
 * panel. Add `overflow-*` yourself — this is the ink and the geometry, not the decision to scroll.
 */
export const SURFACE_SCROLL: Record<Surface, string> = {
  chassis: "ik-scroll",
  work: "ik-scroll",
};

/** The same bar for a box that only moves sideways — it keeps vertical scroll chaining on. */
export const SURFACE_SCROLL_X: Record<Surface, string> = {
  chassis: "ik-scroll-x",
  work: "ik-scroll-x",
};

/**
 * The two inks `ik-scroll-head` paints the heading band with, so the band reaches across the
 * scrollbar's rail instead of stopping 9px short of the panel's edge.
 *
 * They are the same two a sticky `<th>` already uses — `SURFACE_INSET_BG` and `SURFACE_BORDER` —
 * written here as custom properties because a gradient cannot read a class. A table whose band is
 * *raised* above its rows rather than inset into them passes its own pair; the log stream is the
 * one place in Iknos that inverts the two.
 */
export const SURFACE_HEAD_BAND: Record<Surface, string> = {
  chassis: "[--ik-head-bg:var(--color-ink-950)] [--ik-head-line:var(--color-ink-800)]",
  work: "[--ik-head-bg:var(--color-ink-950)] [--ik-head-line:var(--color-ink-800)]",
};
