"use client";

import { useEffect } from "react";

import type { SpanArrows } from "@components/traces/detail/interfaces/traceDetailTypes";

/** A field the reader is typing in keeps its own arrows. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * ↑ / ↓ move the picked span through the waterfall (IKN-132), and the row scrolls into view. The
 * first press with nothing picked lands on the first line.
 */
export const useSpanArrows = ({ lines, pickedId, onPick }: SpanArrows) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || lines.length === 0) return;
      event.preventDefault();
      const at = lines.findIndex((line) => line.span.spanId === pickedId);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = lines[Math.min(lines.length - 1, Math.max(0, at === -1 ? 0 : at + step))];
      onPick(next.span.spanId);
      document.querySelector(`[data-span-id="${CSS.escape(next.span.spanId)}"]`)?.scrollIntoView({ block: "nearest" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lines, pickedId, onPick]);
};
