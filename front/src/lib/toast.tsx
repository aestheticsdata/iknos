"use client";

import { TONE, TONE_TEXT } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { X } from "lucide-react";
import { toast } from "sonner";

import type { Tone } from "@lib/interfaces/toneTypes";

/** Long enough to read a short sentence twice, which is the actual bar. */
const LIFETIME_MS = 4000;

/**
 * Raise a toast through shadcn's Sonner (`components/ui/sonner.tsx`, mounted once in `AppChassis`).
 *
 * A custom body rather than Sonner's own, for the two handles the demo film reads: every toast is
 * `data-testid="toast"` with its `data-tone`, and its close button is `toast-dismiss`.
 */
export const showToast = (message: string, tone: Tone = TONE.neutral) =>
  toast.custom(
    (id) => (
      <div
        className={cn(
          "flex items-center gap-2 rounded-md border border-ink-700 bg-popover px-2.5 py-1.5 font-mono text-xs shadow-md",
          TONE_TEXT[tone],
        )}
        data-testid="toast"
        data-tone={tone}
      >
        <span>{message}</span>
        <button
          type="button"
          onClick={() => toast.dismiss(id)}
          aria-label="Dismiss"
          data-testid="toast-dismiss"
          className="text-slate-500 transition-colors duration-150 ease-out hover:text-slate-100"
        >
          <X
            className="size-3"
            aria-hidden="true"
          />
        </button>
      </div>
    ),
    { duration: LIFETIME_MS },
  );
