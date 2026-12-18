import { CircleAlert, Info, TriangleAlert } from "lucide-react";

/** Theme D's three log severities (IKN-129): chip, text ink, icon, row tint, bar fill. */
export const LEVEL_INK = {
  error: {
    chip: "border-red-500/25 bg-red-500/15 text-red-400",
    text: "text-red-400",
    Icon: CircleAlert,
    row: "bg-red-500/5",
    fill: "var(--color-red-500)",
  },
  warn: {
    chip: "border-amber-500/25 bg-amber-500/15 text-amber-300",
    text: "text-amber-300",
    Icon: TriangleAlert,
    row: "",
    fill: "var(--color-amber-500)",
  },
  info: {
    chip: "border-slate-700 bg-ink-850 text-slate-300",
    text: "text-slate-400",
    Icon: Info,
    row: "",
    fill: "var(--color-slate-600)",
  },
} as const;
