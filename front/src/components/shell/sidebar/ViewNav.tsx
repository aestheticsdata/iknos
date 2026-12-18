"use client";

import { activeViewHref, SHELL_VIEWS, VIEW_BADGE } from "@components/shell/sidebar/shellViews";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@components/ui/sidebar";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useAlertCounts } from "@lib/useAlertCounts";
import { useIssueCounts } from "@lib/useIssueCounts";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * The views (IKN-128). Each link carries the query string, so the service, hosts and period travel
 * from one view to the next. The issues count is scoped to the selected service, the alerts count
 * is fleet-wide and red, and absent at zero: a red `0` would be a warning that never means anything.
 */
export const ViewNav = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const active = activeViewHref(pathname);
  const { counts: issues } = useIssueCounts();
  const { total: firing } = useAlertCounts();

  const countOf = (badge: string) => {
    if (badge === VIEW_BADGE.issues) return issues?.unresolved ?? null;
    if (badge === VIEW_BADGE.alerts) return firing !== null && firing > 0 ? firing : null;
    return null;
  };

  return (
    <SidebarGroup
      className="p-0"
      data-tour={TOUR_ANCHOR.views}
    >
      <SidebarMenu
        aria-label={SHELL_TEXT.viewsLabel}
        className="gap-px"
      >
        {SHELL_VIEWS.map(({ key, label, href, Icon, badge }) => {
          const count = countOf(badge);
          return (
            <SidebarMenuItem key={key}>
              <SidebarMenuButton
                asChild
                isActive={href === active}
                tooltip={label}
                className="h-8.5 gap-3 px-2.5 text-slate-300 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200 data-[active=true]:bg-cyan-950 data-[active=true]:text-slate-50"
              >
                <Link
                  href={search ? `${href}?${search}` : href}
                  data-testid="rail-view-link"
                  data-view={key}
                >
                  <Icon
                    className={cn(href === active ? "text-cyan-400" : "text-slate-400")}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </Link>
              </SidebarMenuButton>
              {count !== null ? (
                <SidebarMenuBadge
                  className={cn(
                    "rounded-full px-1.75 font-mono text-micro tabular-nums",
                    badge === VIEW_BADGE.alerts ? "bg-red-500/15 text-red-400" : "bg-ink-850 text-slate-400",
                  )}
                  data-testid="rail-badge"
                  data-view={key}
                >
                  {count}
                </SidebarMenuBadge>
              ) : null}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
};
