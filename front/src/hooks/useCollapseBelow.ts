"use client";

import { useSidebar } from "@components/ui/sidebar";
import { useEffect } from "react";

/**
 * Starts the sidebar folded on a window narrower than `px` (IKN-128). Once, on mount: a reader who
 * then opens it with ⌘B keeps it open, and resizing never fights them.
 */
export const useCollapseBelow = (px: number) => {
  const { setOpen } = useSidebar();

  useEffect(() => {
    if (window.innerWidth < px) setOpen(false);
  }, []);
};
