"use client";

import { useEffect, useState } from "react";

import type { DelegatedHint } from "@src/hooks/interfaces/delegatedHintTypes";
import type { RefObject } from "react";

/**
 * One listener for a whole subtree's hints: any descendant carrying `data-hint` is hinted.
 *
 * For tables of thousands of cells, where a tooltip per cell would be thousands of components that
 * say nothing until hovered. Entering a hinted element (`mouseover`, once per element rather than
 * per pixel) and keyboard focus (`:focus-visible` only, so a click does not leave a bubble
 * behind) both arm it; leaving, blurring and Escape clear it.
 */
export const useDelegatedHint = (root: RefObject<HTMLElement | null>) => {
  const [hint, setHint] = useState<DelegatedHint | null>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;

    const arm = (target: EventTarget | null) => {
      const hinted = target instanceof Element ? target.closest<HTMLElement>("[data-hint]") : null;
      const text = hinted?.dataset.hint;
      setHint(hinted && text ? { rect: hinted.getBoundingClientRect(), text } : null);
    };
    const move = (event: MouseEvent) => arm(event.target);
    const focus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target.matches(":focus-visible")) arm(event.target);
    };
    const clear = () => setHint(null);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHint(null);
    };

    element.addEventListener("mouseover", move);
    element.addEventListener("mouseleave", clear);
    element.addEventListener("focusin", focus);
    element.addEventListener("focusout", clear);
    element.addEventListener("keydown", dismiss);
    window.addEventListener("scroll", clear, true);
    return () => {
      element.removeEventListener("mouseover", move);
      element.removeEventListener("mouseleave", clear);
      element.removeEventListener("focusin", focus);
      element.removeEventListener("focusout", clear);
      element.removeEventListener("keydown", dismiss);
      window.removeEventListener("scroll", clear, true);
    };
  }, [root]);

  return hint;
};
