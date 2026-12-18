"use client";

import { VIEW_BADGE } from "@components/shell/sidebar/shellViews";
import { SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem } from "@components/ui/sidebar";
import { cn } from "@lib/utils";
import Link from "next/link";

import type { ViewRowProps } from "@components/shell/interfaces/shellTypes";

/** One view row, 28 px (IKN-143): icon, label, and its count when it has one. */
export const ViewRow = ({ view, label, active, count, tone, search, nested = false }: ViewRowProps) => (
  <SidebarMenuItem>
    <SidebarMenuButton
      asChild
      isActive={active}
      tooltip={view.label}
      className={cn(
        "h-7 gap-2.5 px-2 text-nav text-slate-300 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200 data-[active=true]:bg-cyan-950 data-[active=true]:font-semibold data-[active=true]:text-slate-50 [&>svg]:size-3.75",
        nested && "pl-7 group-data-[collapsible=icon]:pl-2",
      )}
    >
      <Link
        href={search ? `${view.href}?${search}` : view.href}
        data-testid="rail-view-link"
        data-view={view.key}
      >
        <view.Icon
          className={cn(active ? "text-cyan-400" : "text-slate-400")}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </Link>
    </SidebarMenuButton>
    {count !== null ? (
      <SidebarMenuBadge
        className={cn(
          "top-1 h-5 rounded-full px-1.5 font-mono text-micro tabular-nums",
          "transition-colors duration-200",
          tone ?? (view.badge === VIEW_BADGE.alerts ? "bg-red-500/15 text-red-400" : "bg-ink-850 text-slate-400"),
        )}
        data-testid="rail-badge"
        data-view={view.key}
      >
        {count}
      </SidebarMenuBadge>
    ) : null}
  </SidebarMenuItem>
);
