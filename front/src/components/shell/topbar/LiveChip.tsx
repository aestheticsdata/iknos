"use client";

import { cn } from "@lib/utils";
import { useViewStatus } from "@lib/viewStatus";
import { SHELL_TEXT } from "@text/shell";
import { Radio } from "lucide-react";

/**
 * LIVE (IKN-128, `ANSWERS.md` §9): lit while the screen is following new data — on Logs, the SSE
 * tail. A state chip, not a button, until each screen's ticket gives the top bar the switch:
 * a button that toggled nothing on a screen would be a dead control. Absent on a screen that
 * publishes no live state.
 */
export const LiveChip = () => {
  const { live } = useViewStatus();
  if (live === null) return null;

  return (
    <span
      className={cn(
        "flex h-7 animate-fade items-center gap-1.5 rounded-md border px-2 font-mono text-micro tracking-wider transition-colors duration-200",
        live ? "border-cyan-900 bg-cyan-950 text-cyan-400" : "border-ink-800 text-slate-500",
      )}
      title={live ? SHELL_TEXT.liveOn : SHELL_TEXT.liveOff}
      data-testid="status-cell"
      data-cell="tail"
    >
      <Radio
        className={cn("size-3", live && "animate-pulse-live")}
        aria-hidden="true"
      />
      {SHELL_TEXT.live}
    </span>
  );
};
