"use client";

import { ageOfPoll, healthOf } from "@lib/collectorTypes";
import { formatLag } from "@lib/format";
import { useCollectorStatus } from "@lib/useCollector";
import { cn } from "@lib/utils";
import { CHASSIS_TEXT } from "@text/chassis";

import type { CollectorHealth } from "@lib/collectorTypes";

const DOT: Record<CollectorHealth, string> = {
  unknown: "bg-slate-500",
  ok: "bg-emerald-400 animate-pulse-live",
  warn: "bg-amber-400",
  down: "bg-red-500",
};

/**
 * The collector in the top bar (IKN-128, from IKN-24's pill): a dot and the lag behind the newest
 * line, or the state in words while there is no lag to give. The title carries the last check.
 */
export const CollectorState = () => {
  const { status, receivedAt, now } = useCollectorStatus();
  const health = healthOf(status, receivedAt, now);
  const lag = health === "unknown" || status?.lagMs === null ? null : formatLag(status?.lagMs ?? 0);
  const age = status === null ? null : ageOfPoll(status, receivedAt, now);
  const title =
    health === "unknown"
      ? CHASSIS_TEXT.collectorUnknownHint
      : age === null
        ? CHASSIS_TEXT.collectorState[health]
        : CHASSIS_TEXT.collectorHint(CHASSIS_TEXT.collectorState[health], formatLag(age));

  return (
    <span
      className="hidden items-center gap-1.5 font-mono text-micro text-slate-400 lg:flex"
      title={title}
      data-testid="collector-pill"
    >
      <span>{CHASSIS_TEXT.collector}</span>
      <span
        className={cn("size-1.5 rounded-full transition-colors duration-200", DOT[health])}
        aria-hidden="true"
      />
      <span className="text-slate-300 tabular-nums">{lag ?? CHASSIS_TEXT.collectorState[health]}</span>
    </span>
  );
};
