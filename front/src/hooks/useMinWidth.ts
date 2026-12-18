"use client";

import { useEffect, useState } from "react";

/** True while the window is at least `px` wide; follows resizes. False before the first layout. */
export const useMinWidth = (px: number) => {
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${px}px)`);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [px]);

  return wide;
};
