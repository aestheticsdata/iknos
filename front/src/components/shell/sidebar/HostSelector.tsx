"use client";

import { HostOption } from "@components/shell/sidebar/HostOption";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@components/ui/dropdown-menu";
import { useSelectedHosts } from "@lib/chassisState";
import { useModalOpen } from "@lib/commandState";
import { toggleHost } from "@lib/hostScope";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useHostList } from "@lib/useHost";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

/**
 * Which machines the screens show (IKN-128, `ANSWERS.md` §6). Every host the collector has heard
 * from is in view by default, the merged view; checking hosts narrows every screen to them. The
 * trigger names the first host in view and counts the rest.
 */
export const HostSelector = () => {
  const list = useHostList();
  const known = list.data?.hosts ?? [];
  const [selected, setSelected] = useSelectedHosts();
  const [open, setOpen] = useState(false);
  useModalOpen(open);

  const inView = selected.length > 0 ? selected : known;
  const [first, ...rest] = inView;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
    >
      <DropdownMenuTrigger
        className="flex h-9.5 w-full items-center gap-2.5 rounded-lg border border-ink-800 bg-ink-900 px-2.5 text-left text-xs text-slate-200 transition-colors duration-150 hover:border-slate-700 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        data-tour={TOUR_ANCHOR.host}
        data-testid="host-selector"
      >
        <span
          className={cn(
            "size-2 flex-none rounded-full ring-3 transition-colors duration-200",
            first ? "bg-emerald-400 ring-emerald-950" : "bg-slate-600 ring-ink-850",
          )}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
          {first ?? SHELL_TEXT.hostsPending}
        </span>
        {rest.length > 0 ? (
          <span className="font-mono text-micro text-slate-400 group-data-[collapsible=icon]:hidden">
            {rest.length === 1 ? SHELL_TEXT.andHost(rest[0]) : SHELL_TEXT.moreHosts(rest.length)}
          </span>
        ) : null}
        <ChevronsUpDown
          className="size-3 flex-none text-slate-400 group-data-[collapsible=icon]:hidden"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 border-ink-800 bg-popover"
      >
        <DropdownMenuLabel className="text-xs text-slate-400">{SHELL_TEXT.hostsLabel}</DropdownMenuLabel>
        <DropdownMenuCheckboxItem
          checked={selected.length === 0}
          onCheckedChange={() => setSelected([])}
          onSelect={(event) => event.preventDefault()}
          className="text-xs"
        >
          {SHELL_TEXT.allHosts}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator className="bg-ink-800" />
        {known.map((host) => (
          <HostOption
            key={host}
            host={host}
            checked={selected.includes(host)}
            onToggle={(picked) => setSelected(toggleHost(selected, picked, known))}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
