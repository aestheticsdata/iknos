"use client";

import { ZoneToggle } from "@components/chassis/ZoneToggle";
import { CollectorState } from "@components/shell/topbar/CollectorState";
import { LiveChip } from "@components/shell/topbar/LiveChip";
import { PeriodToggle } from "@components/shell/topbar/PeriodToggle";
import { SearchTrigger } from "@components/shell/topbar/SearchTrigger";
import { ShellBreadcrumb } from "@components/shell/topbar/ShellBreadcrumb";
import { ShellClock } from "@components/shell/topbar/ShellClock";
import { SidebarTrigger } from "@components/ui/sidebar";
import { SHELL_TEXT } from "@text/shell";

/**
 * The top bar (IKN-128, `DTopbar.dc.html`), 60 px: breadcrumb, search (⌘K), collector, period,
 * LIVE, clock, UTC | local. Under 768 px the sidebar is a sheet opened from the menu button here,
 * and the period folds into a menu.
 */
export const ShellTopBar = () => (
  <header
    className="flex h-topbar flex-none items-center gap-3 border-b border-ink-800 bg-ink-950 px-4"
    data-testid="top-bar"
  >
    <SidebarTrigger
      aria-label={SHELL_TEXT.openMenu}
      className="size-8 text-slate-400 md:hidden"
    />
    <ShellBreadcrumb />
    <div className="flex min-w-0 flex-1 justify-center px-2">
      <SearchTrigger />
    </div>
    <div className="flex flex-none items-center gap-3">
      <CollectorState />
      <PeriodToggle />
      <LiveChip />
      <ShellClock />
      <span className="hidden sm:inline">
        <ZoneToggle />
      </span>
    </div>
  </header>
);
