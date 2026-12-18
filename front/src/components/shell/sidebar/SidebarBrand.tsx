"use client";

import { SidebarTrigger } from "@components/ui/sidebar";
import { SHELL_TEXT } from "@text/shell";

/** The 28 px header (IKN-143): 18 px mark, wordmark, collapse button. Collapsed, only the button stays. */
export const SidebarBrand = () => (
  <div className="flex h-7 items-center gap-2 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
    {/* biome-ignore lint/performance/noImgElement: an 18 px SVG mark, nothing for next/image to optimise. */}
    <img
      src="/icons/favicon.svg"
      alt=""
      width={18}
      height={18}
      className="size-4.5 group-data-[collapsible=icon]:hidden"
    />
    <span className="flex-1 font-display text-brand font-bold tracking-[.14em] text-slate-200 group-data-[collapsible=icon]:hidden">
      {SHELL_TEXT.brand}
    </span>
    <SidebarTrigger
      aria-label={SHELL_TEXT.collapse}
      title={SHELL_TEXT.collapse}
      className="size-6 border border-ink-800 text-slate-400 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200"
    />
  </div>
);
