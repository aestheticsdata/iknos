"use client";

import { DropdownMenuCheckboxItem } from "@components/ui/dropdown-menu";
import { HOST_LEVEL } from "@lib/interfaces/hostTypes";
import { useHostNow } from "@lib/useHost";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";

import type { HostOptionProps } from "@components/shell/interfaces/shellTypes";
import type { HostLevel } from "@lib/interfaces/hostTypes";

/** The level of a gauge, as the ink its figure is printed in. */
const LEVEL_INK: Record<HostLevel, string> = {
  [HOST_LEVEL.ok]: "text-slate-300",
  [HOST_LEVEL.warning]: "text-amber-300",
  [HOST_LEVEL.critical]: "text-red-400",
  [HOST_LEVEL.none]: "text-slate-300",
  [HOST_LEVEL.unknown]: "text-slate-500",
};

const pct = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

/**
 * One host in the selector (IKN-128, `ANSWERS.md` §6): a checkbox and the compact reading of the
 * machine — CPU, memory, disk — coloured by the alert levels the API already computes. Polled only
 * while the menu is open, since the item is only mounted then.
 */
export const HostOption = ({ host, checked, onToggle }: HostOptionProps) => {
  const { data } = useHostNow(host);
  const reading = data?.reading ?? null;

  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      onCheckedChange={() => onToggle(host)}
      onSelect={(event) => event.preventDefault()}
      className="flex-col items-start gap-1 py-2"
    >
      <span className="font-mono text-xs text-slate-200">{host}</span>
      {reading ? (
        <span className="flex gap-3 font-mono text-micro tabular-nums">
          <span className={LEVEL_INK[reading.cpuLevel]}>
            {SHELL_TEXT.hostCpu} {pct(reading.cpuPct)}
          </span>
          <span className={LEVEL_INK[reading.memory.level]}>
            {SHELL_TEXT.hostMem} {pct(reading.memory.pct)}
          </span>
          <span className={LEVEL_INK[reading.disk.level]}>
            {SHELL_TEXT.hostDisk} {pct(reading.disk.pct)}
          </span>
        </span>
      ) : (
        <span className={cn("font-mono text-micro text-slate-500", data === null && "animate-pulse")}>
          {SHELL_TEXT.hostUnread}
        </span>
      )}
    </DropdownMenuCheckboxItem>
  );
};
