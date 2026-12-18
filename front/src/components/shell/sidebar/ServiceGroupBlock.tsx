"use client";

import { HEALTH_DOT, worstHealth } from "@components/shell/sidebar/healthInk";
import { ServiceRow } from "@components/shell/sidebar/ServiceRow";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@components/ui/collapsible";
import { SidebarMenuItem, SidebarMenuSub } from "@components/ui/sidebar";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { ChevronDown } from "lucide-react";

import type { ServiceGroupBlockProps } from "@components/shell/interfaces/shellTypes";

/** An app and its services, folded open by default (IKN-128). */
export const ServiceGroupBlock = ({ group, selected, onSelect }: ServiceGroupBlockProps) => {
  const worst = worstHealth(group.services.map((item) => item.service.health?.status));

  return (
    <Collapsible
      defaultOpen
      asChild
      className="group/app"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger
          className="flex h-7.5 w-full items-center gap-2 rounded-md px-1.5 text-left text-xs font-semibold text-slate-200 transition-colors duration-150 hover:bg-ink-850"
          aria-label={SHELL_TEXT.toggleGroup(group.title)}
        >
          <ChevronDown
            className="size-3 flex-none text-slate-500 transition-transform duration-200 group-data-[state=closed]/app:-rotate-90"
            aria-hidden="true"
          />
          <span
            className="grid size-4.5 flex-none place-items-center rounded-sm bg-ink-850 font-mono text-micro text-slate-400"
            aria-hidden="true"
          >
            {group.title.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1 truncate">{group.title}</span>
          <span
            className={cn("mr-1 size-1.75 flex-none rounded-full", worst ? HEALTH_DOT[worst] : "bg-transparent")}
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
          <SidebarMenuSub className="mx-0 mr-0 ml-3 gap-px border-ink-800 py-0.5 pr-0 pl-1.5">
            {group.services.map((item) => (
              <ServiceRow
                key={item.service.name}
                item={item}
                selected={selected === item.service.name}
                onSelect={onSelect}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
};
