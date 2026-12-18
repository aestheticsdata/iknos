import type { Severity } from "@lib/alertTypes";

/** Each severity's ink in theme D (IKN-134): the timeline bars, the chips, the strip. */
export const SEVERITY_INK: Record<Severity, string> = {
  critical: "var(--color-red-500)",
  warning: "var(--color-amber-500)",
  info: "var(--color-sky-400)",
};

/** Severity chips: border, ground and text in the same hue. */
export const SEVERITY_CHIP: Record<Severity, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-300",
  warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  info: "border-sky-400/40 bg-sky-400/10 text-sky-300",
};

export const severityOf = (raw: string): Severity =>
  raw === "critical" || raw === "warning" || raw === "info" ? raw : "info";
