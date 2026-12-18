"use client";

import { easeOutCubic } from "@lib/figure";
import { useEffect, useRef, useState } from "react";

const COUNT_MS = 850;

/**
 * A number that counts up to `target` (IKN-146, PFA's `useCountUp`): from 0 on first render, then
 * from wherever it stands to each new target, so a poll eases instead of jumping. Reduced motion
 * gets the target at once.
 */
export function useCountUp(target: number) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setShown(target);
      return;
    }
    const from = current.current;
    // Declared before the step that reassigns them, and no `??=`: the React Compiler can lower
    // neither a frame id read inside its own initialiser nor a logical assignment.
    let start: number | null = null;
    let frame = 0;
    const step = (now: number) => {
      if (start === null) start = now;
      const t = Math.min(1, (now - start) / COUNT_MS);
      current.current = from + (target - from) * easeOutCubic(t);
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
