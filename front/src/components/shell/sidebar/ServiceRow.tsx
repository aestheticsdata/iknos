"use client";

import { Sparkline } from "@components/charts/kit/Sparkline";
import { HEALTH_DOT, HEALTH_LINE } from "@components/shell/sidebar/healthInk";
import { SidebarMenuSubButton, SidebarMenuSubItem } from "@components/ui/sidebar";
import { foldSum } from "@lib/charts/barGeometry";
import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { Cog, Monitor, Server } from "lucide-react";

import type { ServiceRowProps } from "@components/shell/interfaces/shellTypes";
import type { ServiceKind } from "@lib/interfaces/serviceGroupTypes";

const KIND_ICON: Record<ServiceKind, typeof Monitor> = {
  [SERVICE_KIND.front]: Monitor,
  [SERVICE_KIND.api]: Server,
  [SERVICE_KIND.worker]: Cog,
};

/** Sixty minutes folded to twenty points: a 40 px line has no room for sixty. */
const SPARK_FOLD = 3;

/**
 * One service (IKN-128): type icon, short name, the last hour of log volume, the health dot. The
 * dot exists only for a probed service (IKN-8); a paused one is dimmed and says so.
 */
export const ServiceRow = ({ item, selected, onSelect }: ServiceRowProps) => {
  const { service, label, kind } = item;
  const Icon = KIND_ICON[kind];
  const status = service.health?.status;

  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        asChild
        isActive={selected}
        className={cn(
          "h-7.5 gap-2.5 pr-1 text-slate-300 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200 data-[active=true]:bg-cyan-950 data-[active=true]:text-slate-50",
          !service.enabled && "opacity-60",
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(service.name)}
          aria-label={SHELL_TEXT.openService(service.name)}
          data-testid="rail-service"
          data-service={service.name}
        >
          <Icon
            className="text-slate-400"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate">
            {label}
            {!service.enabled ? (
              <span className="ml-1.5 font-mono text-micro text-slate-500">{SHELL_TEXT.paused}</span>
            ) : null}
            {status ? <span className="sr-only"> — {SHELL_TEXT.healthWord[status] ?? status}</span> : null}
          </span>
          <Sparkline
            values={foldSum(service.sparkline, SPARK_FOLD)}
            color={status ? HEALTH_LINE[status] : HEALTH_LINE.ok}
            className="h-3.5 w-10 flex-none"
          />
          <span
            className={cn("size-1.75 flex-none rounded-full", status ? HEALTH_DOT[status] : "bg-transparent")}
            aria-hidden="true"
          />
        </button>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  );
};
