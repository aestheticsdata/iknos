"use client";

import { SidebarTrigger } from "@components/ui/sidebar";
import { SHELL_TEXT } from "@text/shell";

/** The mark, the wordmark and the collapse button (IKN-128). Collapsed, only the button stays. */
export const SidebarBrand = () => (
  <div className="flex items-center gap-2.5 px-1.5 py-0.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
    {/* biome-ignore lint/performance/noImgElement: a 24 px SVG mark, nothing for next/image to optimise. */}
    <img
      src="/icons/favicon-dark.svg"
      alt=""
      width={24}
      height={24}
      className="size-6 group-data-[collapsible=icon]:hidden"
    />
    <span className="flex-1 font-display text-base font-bold tracking-[.14em] text-slate-200 group-data-[collapsible=icon]:hidden">
      {SHELL_TEXT.brand}
    </span>
    <SidebarTrigger
      aria-label={SHELL_TEXT.collapse}
      title={SHELL_TEXT.collapse}
      className="size-8 border border-ink-800 text-slate-400 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200"
    />
  </div>
);
