"use client";

import { HostSelector } from "@components/shell/sidebar/HostSelector";
import { IngestBlock } from "@components/shell/sidebar/IngestBlock";
import { ProfileRow } from "@components/shell/sidebar/ProfileRow";
import { ServiceTree } from "@components/shell/sidebar/ServiceTree";
import { SidebarBrand } from "@components/shell/sidebar/SidebarBrand";
import { ViewNav } from "@components/shell/sidebar/ViewNav";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@components/ui/sidebar";
import { useCollapseBelow } from "@src/hooks/useCollapseBelow";
import { SHELL_TEXT } from "@text/shell";

import type { ServiceListProps } from "@components/shell/interfaces/shellTypes";

/** Under this width the sidebar opens as the icon rail (IKN-128); under 768 px it is a sheet. */
const COLLAPSE_BELOW_PX = 1024;

/**
 * The sidebar (IKN-128, `components-sidebar.png`): brand, host selector, views, services by app,
 * ingest, sign out. shadcn's `Sidebar` in icon mode: ⌘B folds it to a 48 px rail of icons, and
 * under 768 px it becomes a sheet behind the top bar's menu button.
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
      <SidebarHeader className="gap-4 px-3 pt-4 pb-2">
        <SidebarBrand />
        <HostSelector />
      </SidebarHeader>
      <SidebarContent className="gap-4.5 overflow-hidden px-3 py-2">
        <ViewNav />
        <ServiceTree services={services} />
      </SidebarContent>
      <SidebarFooter className="gap-2 px-3 pb-3">
        <IngestBlock />
        <ProfileRow />
      </SidebarFooter>
    </Sidebar>
  );
};
