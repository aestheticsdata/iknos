"use client";

import { usePalette } from "@lib/commandState";
import { SHELL_TEXT } from "@text/shell";
import { Search } from "lucide-react";

/** The top bar's search field, which is the ⌘K palette's door (IKN-128). */
export const SearchTrigger = () => {
  const { show } = usePalette();

  return (
    <button
      type="button"
      onClick={show}
      className="flex h-8 w-full max-w-sm min-w-0 items-center gap-2 rounded-md border border-ink-800 bg-ink-900 px-2.5 text-left text-xs text-slate-500 transition-colors duration-150 hover:border-slate-700 hover:text-slate-400"
      data-testid="palette-trigger"
    >
      <Search
        className="size-3.5 flex-none"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{SHELL_TEXT.searchPlaceholder}</span>
      <kbd className="hidden rounded-sm border border-ink-800 px-1 font-mono text-micro sm:inline">⌘K</kbd>
    </button>
  );
};
