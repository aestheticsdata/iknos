"use client";

import { PinnedServices } from "@components/shell/sidebar/PinnedServices";
import { ServiceGroupBlock } from "@components/shell/sidebar/ServiceGroupBlock";
import { ServiceRow } from "@components/shell/sidebar/ServiceRow";
import { SidebarGroup, SidebarInput, SidebarMenu, useSidebar } from "@components/ui/sidebar";
import { useSelectedService } from "@lib/chassisState";
import { useCommand } from "@lib/commandState";
import { usePinnedServices } from "@lib/pinnedServices";
import { ROUTES, servicePagePath } from "@lib/routes";
import { filterServices } from "@lib/serviceFilter";
import { groupServices, healthTally } from "@lib/serviceGroups";
import { isFailing, opensItself, pinnedOf } from "@lib/sidebarServices";
import { TOUR_ANCHOR } from "@lib/tourState";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import type { ServiceListProps } from "@components/shell/interfaces/shellTypes";

/**
 * The services, grouped by app (IKN-128, `ANSWERS.md` §7): the tally, the filter (`S`), the groups,
 * and the apps of one service as plain rows among them (IKN-149).
 * Picking a service scopes every view to it, as the rail always has; picking it again goes back to
 * every service. Hidden in the icon rail, where a name has no room.
 */
export const ServiceTree = ({ services }: ServiceListProps) => {
  const [selected, setSelected] = useSelectedService();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [failingOnly, setFailingOnly] = useState(false);
  const pinned = usePinnedServices();
  const input = useRef<HTMLInputElement>(null);
  const { isMobile, setOpen, setOpenMobile } = useSidebar();
  const failing = services.filter(isFailing).length;
  const shown = filterServices(failingOnly ? services.filter(isFailing) : services, query);
  const groups = groupServices(shown);
  const tally = healthTally(services);
  const filtered = query !== "" || failingOnly;
  const onSelect = (name: string) => {
    // A new pick opens the service's page (IKN-142); a second click on it clears the filter where
    // the reader is, except on the page that needs one.
    if (name !== selected) router.push(servicePagePath(new URLSearchParams(params.toString()), name));
    else if (pathname === ROUTES.service) router.push(ROUTES.logs);
    else setSelected(null);
  };

  useCommand("services.focus", () => {
    if (isMobile) setOpenMobile(true);
    else setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  });

  return (
    <SidebarGroup
      className="min-h-0 flex-1 gap-1.5 p-0 group-data-[collapsible=icon]:hidden"
      data-testid="rail-services"
      data-tour={TOUR_ANCHOR.services}
    >
      {services.length > 0 ? (
        <div className="flex flex-none items-center gap-1">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <SidebarInput
              ref={input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") input.current?.blur();
              }}
              placeholder={SHELL_TEXT.filterCount(services.length)}
              aria-label={SHELL_TEXT.filterLabel}
              className="h-6.5 border-ink-800 bg-ink-900 pr-6 pl-6.5 text-ui"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm border border-ink-800 px-1 font-mono text-micro text-slate-500">
              {SHELL_TEXT.filterKey}
            </kbd>
          </div>
          {failing > 0 ? (
            <button
              type="button"
              onClick={() => setFailingOnly((on) => !on)}
              aria-pressed={failingOnly}
              aria-label={failingOnly ? SHELL_TEXT.failingAll : SHELL_TEXT.failingOnly(failing)}
              className={cn(
                "h-6.5 flex-none rounded-md border px-1.5 font-mono text-micro tabular-nums transition-colors duration-150",
                failingOnly
                  ? "border-red-500/40 bg-red-500/15 text-red-300"
                  : "border-ink-800 text-red-400 hover:bg-ink-850",
              )}
              data-testid="rail-failing"
            >
              {SHELL_TEXT.failingToggle(failing)}
            </button>
          ) : null}
        </div>
      ) : null}

      <SidebarMenu className="ik-scroll min-h-0 flex-1 gap-px overflow-y-auto pr-1">
        <PinnedServices
          services={pinnedOf(shown, pinned)}
          selected={selected}
          onSelect={onSelect}
        />
        {services.length > 0 ? (
          <li className="mt-1 flex items-baseline gap-2 px-1 pb-0.5 font-mono text-section tracking-wider uppercase">
            <span className="flex-1 text-slate-500">{SHELL_TEXT.allTally}</span>
            <span className="text-emerald-400">{SHELL_TEXT.okCount(tally.ok)}</span>
            <span className={cn(tally.down > 0 ? "text-red-400" : "text-slate-500")}>
              {SHELL_TEXT.downCount(tally.down)}
            </span>
          </li>
        ) : null}
        {services.length > 0 && selected !== null ? (
          <li>
            <button
              type="button"
              onClick={() => setSelected(null)}
              data-testid="rail-all"
              className="flex h-7 w-full animate-fade items-center rounded-md px-2 text-left text-xs text-cyan-400 transition-colors duration-150 hover:bg-ink-850"
            >
              {SHELL_TEXT.allServices}
            </button>
          </li>
        ) : null}
        {groups.map((group) =>
          // An app of one service is that service: a row, with no caret to open (IKN-149).
          group.services.length === 1 ? (
            <ServiceRow
              key={group.key}
              item={group.services[0]}
              selected={selected === group.services[0].service.name}
              onSelect={onSelect}
              pinned={pinned.includes(group.services[0].service.name)}
            />
          ) : (
            <ServiceGroupBlock
              // A filter or a new selection remounts the group so its opening follows them.
              key={`${group.key}:${filtered}:${selected ?? ""}`}
              group={group}
              selected={selected}
              onSelect={onSelect}
              open={filtered || opensItself(group, selected)}
              pinned={pinned}
            />
          ),
        )}
        {services.length > 0 && groups.length === 0 ? (
          <li className="animate-fade px-2 py-1.5 text-xs text-slate-500">{SHELL_TEXT.noMatch}</li>
        ) : null}
        {services.length === 0 ? <li className="px-2 py-1.5 text-xs text-slate-500">{SHELL_TEXT.noServices}</li> : null}
      </SidebarMenu>
    </SidebarGroup>
  );
};
