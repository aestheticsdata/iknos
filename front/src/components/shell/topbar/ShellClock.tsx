"use client";

import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { useEffect, useState } from "react";

/**
 * The mono clock (IKN-128, from the top bar's clock of IKN-38). Empty until mounted: the server and
 * the browser disagree on the time, and React would call that a hydration error. It reads the zone
 * the toggle beside it names, and carries the zone flash (IKN-47) on an inner span, since the flash
 * mixes from `currentcolor`.
 */
export const ShellClock = () => {
  const { tz } = useZone();
  const [now, setNow] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setNow(timeLabel(Date.now(), 1_000, tz));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tz]);

  return (
    <span
      className="hidden w-16 text-right font-mono text-sm text-slate-200 tabular-nums sm:inline"
      data-testid="clock"
    >
      <span
        className="ik-zone-flash ik-zone-lift"
        suppressHydrationWarning
      >
        {now ?? ""}
      </span>
    </span>
  );
};
