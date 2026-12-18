"use client";

import { AI_VIEWS, activeViewHref, MAIN_VIEWS, TAIL_VIEWS, VIEW_BADGE } from "@components/shell/sidebar/shellViews";
import { ViewRow } from "@components/shell/sidebar/ViewRow";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@components/ui/collapsible";
import { SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@components/ui/sidebar";
import { KAFKA_LAG_WARN } from "@lib/collectorTypes";
import { formatCount } from "@lib/format";
import { lagHealth } from "@lib/ingestKafka";
import { INGEST_HEALTH } from "@lib/interfaces/ingestKafkaTypes";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useAlertCounts } from "@lib/useAlertCounts";
import { useCollectorStatus } from "@lib/useCollector";
import { useIssueCounts } from "@lib/useIssueCounts";
import { cn } from "@lib/utils";
import { CHASSIS_TEXT } from "@text/chassis";
import { SHELL_TEXT } from "@text/shell";
import { ChevronRight, Sparkles } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

import type { ShellView } from "@components/shell/interfaces/shellTypes";

/** The Ingest row's `lag N` (IKN-143): green, amber from half the alert threshold, red past it. */
const LAG_BADGE = {
  [INGEST_HEALTH.healthy]: "bg-emerald-500/15 text-emerald-400",
  [INGEST_HEALTH.lagging]: "bg-amber-500/15 text-amber-300",
  [INGEST_HEALTH.down]: "bg-red-500/15 text-red-400",
} as const;

/**
 * The compact sidebar's views (IKN-143): Logs, Metrics, Traffic, Hosts; the **AI** group, folded by
 * default and open while one of its pages is; Issues and Alerts with their counts. In the icon bar
 * the group's header goes and its four icons show directly.
 */
export const ViewNav = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const active = activeViewHref(pathname);
  const { counts: issues } = useIssueCounts();
  const { total: firing } = useAlertCounts();
  const { status } = useCollectorStatus();
  const writerLag = status?.pipeline.writerLag ?? null;
  const aiActive = AI_VIEWS.some((view) => view.href === active);
  const [aiOpen, setAiOpen] = useState(false);

  const countOf = (view: ShellView) => {
    if (view.badge === VIEW_BADGE.issues) return issues?.unresolved ?? null;
    if (view.badge === VIEW_BADGE.alerts) return firing !== null && firing > 0 ? firing : null;
    if (view.badge === VIEW_BADGE.lag)
      return writerLag === null ? null : CHASSIS_TEXT.ingestLag(formatCount(writerLag));
    return null;
  };

  const row = (view: ShellView, label: string, nested = false) => (
    <ViewRow
      key={view.key}
      view={view}
      label={label}
      active={view.href === active}
      count={countOf(view)}
      tone={view.badge === VIEW_BADGE.lag ? LAG_BADGE[lagHealth(writerLag, KAFKA_LAG_WARN)] : null}
      search={search}
      nested={nested}
    />
  );

  return (
    <SidebarGroup
      className="p-0"
      data-tour={TOUR_ANCHOR.views}
    >
      <SidebarMenu
        aria-label={SHELL_TEXT.viewsLabel}
        className="gap-px"
      >
        {MAIN_VIEWS.map((view) => row(view, view.label))}
        <Collapsible
          open={aiActive || aiOpen}
          onOpenChange={setAiOpen}
          className="group/ai"
        >
          <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
            <CollapsibleTrigger asChild>
              <SidebarMenuButton
                className="h-7 gap-2.5 px-2 text-nav text-slate-300 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200 [&>svg]:size-3.75"
                data-testid="rail-ai-group"
              >
                <Sparkles
                  className={cn(aiActive ? "text-cyan-400" : "text-slate-400")}
                  aria-hidden="true"
                />
                <span className="flex-1">{CHASSIS_TEXT.viewAi}</span>
                <ChevronRight
                  className="text-slate-500 transition-transform duration-200 group-data-[state=open]/ai:rotate-90"
                  aria-hidden="true"
                />
              </SidebarMenuButton>
            </CollapsibleTrigger>
          </SidebarMenuItem>
          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down group-data-[collapsible=icon]:block!">
            {AI_VIEWS.map((view) => row(view, CHASSIS_TEXT.viewAiShort[view.key] ?? view.label, true))}
          </CollapsibleContent>
        </Collapsible>
        {TAIL_VIEWS.map((view) => row(view, view.label))}
      </SidebarMenu>
    </SidebarGroup>
  );
};
