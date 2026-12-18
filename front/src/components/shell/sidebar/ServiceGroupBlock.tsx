"use client";

import { HEALTH_DOT, worstHealth } from "@components/shell/sidebar/healthInk";
import { ServiceRow } from "@components/shell/sidebar/ServiceRow";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@components/ui/collapsible";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { ChevronRight } from "lucide-react";

import type { ServiceGroupBlockProps } from "@components/shell/interfaces/shellTypes";

/**
 * One app's group, 24 px (IKN-143): folded unless `open` says otherwise (a failure, the selected
 * service, a filter), with its service count and worst health dot. Its services hang under an
 * `ink-800` line.
 */
export const ServiceGroupBlock = ({ group, selected, onSelect, open, pinned }: ServiceGroupBlockProps) => {
  const worst = worstHealth(group.services.map((item) => item.service.health?.status));

  return (
    <Collapsible
      defaultOpen={open}
      asChild
      className="group/app"
    >
      <li>
        <CollapsibleTrigger
          className="flex h-6 w-full items-center gap-1.5 rounded-md px-1 text-left text-ui font-medium text-slate-200 transition-colors duration-150 hover:bg-ink-850"
          aria-label={SHELL_TEXT.toggleGroup(group.title)}
          data-testid="rail-group"
        >
          <ChevronRight
            className="size-3 flex-none text-slate-500 transition-transform duration-200 group-data-[state=open]/app:rotate-90"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate">{group.title}</span>
          <span className="font-mono text-micro text-slate-500 tabular-nums">{group.services.length}</span>
          <span
            className={cn("mr-1 size-1.5 flex-none rounded-full", worst ? HEALTH_DOT[worst] : "bg-transparent")}
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
          <ul className="ml-2.5 flex flex-col gap-px border-l border-ink-800 py-0.5 pl-1.5">
            {group.services.map((item) => (
              <ServiceRow
                key={item.service.name}
                item={item}
                selected={selected === item.service.name}
                onSelect={onSelect}
                pinned={pinned.includes(item.service.name)}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
};
