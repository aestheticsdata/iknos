"use client";

import { ServiceGroupBlock } from "@components/shell/sidebar/ServiceGroupBlock";
import { SidebarGroup, SidebarInput, SidebarMenu, useSidebar } from "@components/ui/sidebar";
import { useSelectedService } from "@lib/chassisState";
import { useCommand } from "@lib/commandState";
import { ROUTES, servicePagePath } from "@lib/routes";
import { filterServices } from "@lib/serviceFilter";
import { groupServices, healthTally } from "@lib/serviceGroups";
import { TOUR_ANCHOR } from "@lib/tourState";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import type { ServiceListProps } from "@components/shell/interfaces/shellTypes";

/**
 * The services, grouped by app (IKN-128, `ANSWERS.md` §7): the tally, the filter (`S`), the groups.
 * Picking a service scopes every view to it, as the rail always has; picking it again goes back to
 * every service. Hidden in the icon rail, where a name has no room.
 */
export const ServiceTree = ({ services }: ServiceListProps) => {
  const [selected, setSelected] = useSelectedService();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { isMobile, setOpen, setOpenMobile } = useSidebar();
  const groups = groupServices(filterServices(services, query), SHELL_TEXT.standalone);
  const tally = healthTally(services);

  useCommand("services.focus", () => {
    if (isMobile) setOpenMobile(true);
    else setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  });

  return (
    <SidebarGroup
      className="min-h-0 flex-1 gap-2.5 p-0 group-data-[collapsible=icon]:hidden"
      data-testid="rail-services"
      data-tour={TOUR_ANCHOR.services}
    >
      <div className="flex items-baseline gap-2 px-1.5 font-mono text-micro tracking-wider uppercase">
        <span className="flex-1 text-slate-400">{SHELL_TEXT.servicesCount(services.length)}</span>
        <span className="text-emerald-400">{SHELL_TEXT.okCount(tally.ok)}</span>
        <span className={cn(tally.down > 0 ? "text-red-400" : "text-slate-500")}>
          {SHELL_TEXT.downCount(tally.down)}
        </span>
      </div>

      {services.length > 0 ? (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <SidebarInput
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") input.current?.blur();
            }}
            placeholder={SHELL_TEXT.filterPlaceholder}
            aria-label={SHELL_TEXT.filterLabel}
            className="h-8 border-ink-800 bg-ink-900 pr-8 pl-8 text-xs"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-sm border border-ink-800 px-1 font-mono text-micro text-slate-500">
            {SHELL_TEXT.filterKey}
          </kbd>
        </div>
      ) : null}

      <SidebarMenu className="ik-scroll min-h-0 flex-1 gap-0.5 overflow-y-auto pr-1">
        {services.length > 0 && selected !== null ? (
          <li>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="flex h-7 w-full animate-fade items-center rounded-md px-2 text-left text-xs text-cyan-400 transition-colors duration-150 hover:bg-ink-850"
            >
              {SHELL_TEXT.allServices}
            </button>
          </li>
        ) : null}
        {groups.map((group) => (
          <ServiceGroupBlock
            key={group.key}
            group={group}
            selected={selected}
            onSelect={(name) => {
              // A new pick opens the service's page (IKN-142); a second click on it clears the
              // filter where the reader is, except on the page that needs one.
              if (name !== selected) router.push(servicePagePath(new URLSearchParams(params.toString()), name));
              else if (pathname === ROUTES.service) router.push(ROUTES.logs);
              else setSelected(null);
            }}
          />
        ))}
        {services.length > 0 && groups.length === 0 ? (
          <li className="animate-fade px-2 py-1.5 text-xs text-slate-500">{SHELL_TEXT.noMatch}</li>
        ) : null}
        {services.length === 0 ? <li className="px-2 py-1.5 text-xs text-slate-500">{SHELL_TEXT.noServices}</li> : null}
      </SidebarMenu>
    </SidebarGroup>
  );
};
