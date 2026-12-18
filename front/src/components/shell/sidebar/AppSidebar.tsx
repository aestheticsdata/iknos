"use client";

import { HostSelector } from "@components/shell/sidebar/HostSelector";
import { ServiceTree } from "@components/shell/sidebar/ServiceTree";
import { SidebarBrand } from "@components/shell/sidebar/SidebarBrand";
import { SidebarFootRow } from "@components/shell/sidebar/SidebarFootRow";
import { ViewNav } from "@components/shell/sidebar/ViewNav";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@components/ui/sidebar";
import { useCollapseBelow } from "@src/hooks/useCollapseBelow";
import { SHELL_TEXT } from "@text/shell";

import type { ServiceListProps } from "@components/shell/interfaces/shellTypes";

/** Under this width the sidebar opens as the icon rail (IKN-128); under 768 px it is a sheet. */
const COLLAPSE_BELOW_PX = 1024;

/**
 * The compact sidebar (IKN-143, handoff update 2 §4): 232 px — 28 px header, one-line host selector,
 * 28 px views with the AI group folded, services filling the rest at 24 px a row, a 30 px footer.
 * shadcn's `Sidebar` in icon mode: ⌘B folds it to a 52 px bar of icons, and under 768 px it becomes
 * a sheet behind the top bar's menu button.
 */
export const AppSidebar = ({ services }: ServiceListProps) => {
  useCollapseBelow(COLLAPSE_BELOW_PX);

  return (
    <Sidebar
      collapsible="icon"
      aria-label={SHELL_TEXT.navLabel}
      className="border-ink-800"
      data-testid="service-rail"
    >
      <SidebarHeader className="gap-2.5 px-2 pt-2 pb-0">
        <SidebarBrand />
        <HostSelector />
      </SidebarHeader>
      <SidebarContent className="gap-2.5 overflow-hidden px-2 pt-2.5">
        <ViewNav />
        <ServiceTree services={services} />
      </SidebarContent>
      <SidebarFooter className="border-t border-ink-800 px-2 py-0.5">
        <SidebarFootRow />
      </SidebarFooter>
    </Sidebar>
  );
};
