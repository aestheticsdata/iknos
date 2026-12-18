import { DISK_INK } from "@lib/hostFormat";
import { HOST_LEVEL } from "@lib/interfaces/hostTypes";

import type { DiskInk, HostLevel } from "@lib/interfaces/hostTypes";

/** The host's health chip in theme D (IKN-141). */
export const LEVEL_CHIP: Record<HostLevel, string> = {
  [HOST_LEVEL.ok]: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  [HOST_LEVEL.warning]: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  [HOST_LEVEL.critical]: "border-red-500/40 bg-red-500/10 text-red-300",
  [HOST_LEVEL.none]: "border-ink-800 bg-ink-850 text-slate-400",
  [HOST_LEVEL.unknown]: "border-ink-800 bg-ink-850 text-slate-500",
};

/** A disk bar's fill per `diskInk`. */
export const DISK_FILL: Record<DiskInk, string> = {
  [DISK_INK.ok]: "bg-cyan-500",
  [DISK_INK.warning]: "bg-amber-500",
  [DISK_INK.critical]: "bg-red-500",
};
