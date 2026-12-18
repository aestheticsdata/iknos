/**
 * The dataviz motion classes (IKN-146), declared once so every chart moves the same way: the
 * tokens live in `styles/animations.css`. Each entry animation is `motion-safe:` — reduced motion
 * shows the final state — and runs on mount only, so a poll never replays it.
 */
export const MOTION = {
  /** A curve, an area or a strip revealed from left to right. */
  drawX: "motion-safe:animate-draw-x",
  /** A horizontal bar growing from its left edge. */
  growX: "origin-left motion-safe:animate-grow-x",
  /** A vertical bar growing from its baseline. */
  growY: "origin-bottom motion-safe:animate-grow-y",
  /** Points fading in. */
  dots: "motion-safe:animate-dots",
  /** A bar's length easing to a new value on a poll. */
  width: "transition-[width] duration-500 ease-data",
  height: "transition-[height] duration-500 ease-data",
  /** Position and length together, for bars placed on an axis (waterfall, timelines). */
  span: "transition-[left,width] duration-500 ease-data",
  opacity: "transition-opacity duration-500 ease-data",
} as const;

/** Recharts' own tween for bars: grow from the baseline on mount, ease between values on a poll. */
export const RECHARTS_BAR_MOTION = {
  isAnimationActive: true,
  animationDuration: 650,
  animationEasing: "ease-out",
} as const;
