import { SERVICE_TAB } from "@lib/interfaces/serviceViewTypes";
import { cn } from "@lib/utils";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";

import type { ServiceTabsProps } from "@components/service/interfaces/serviceViewTypes";

/** Overview / Logs / Routes (count) / Issues / Alerts — the tab is in `?tab=`. */
export const ServiceTabs = ({ tab, onTab, routeCount }: ServiceTabsProps) => (
  <div
    role="tablist"
    aria-label={SERVICE_PAGE_TEXT.tabsLabel}
    className="ik-scroll-x flex flex-none gap-0.5 overflow-x-auto border-b border-ink-800"
  >
    {Object.values(SERVICE_TAB).map((key) => (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={tab === key}
        onClick={() => onTab(key)}
        className={cn(
          "flex h-9 items-center gap-1.5 border-b-2 px-3.5 text-sm whitespace-nowrap transition-colors duration-150",
          tab === key ? "border-cyan-400 text-slate-50" : "border-transparent text-slate-400 hover:text-slate-200",
        )}
        data-testid="service-tab"
        data-tab={key}
      >
        {SERVICE_PAGE_TEXT.tabs[key]}
        {key === SERVICE_TAB.routes && routeCount !== null && (
          <span className="rounded-sm bg-ink-850 px-1 font-mono text-micro text-slate-400">{routeCount}</span>
        )}
      </button>
    ))}
  </div>
);
