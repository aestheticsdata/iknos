"use client";

import { SHELL_VIEWS } from "@components/shell/sidebar/shellViews";
import { LoadingNote } from "@components/states/LoadingNote";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@components/ui/dialog";
import { useSelectedService } from "@lib/chassisState";
import { useModalOpen, usePalette } from "@lib/commandState";
import { useOpenIssue } from "@lib/issueState";
import { useLogQueryState } from "@lib/logQuery";
import { LOG_QUERY_VIEWS, ROUTES } from "@lib/routes";
import { useOpenTrace } from "@lib/traceState";
import { usePaletteSearch } from "@lib/usePaletteSearch";
import { CHASSIS_TEXT } from "@text/chassis";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import type { SearchHit, SearchHitType } from "@lib/searchTypes";

/** What `⏎` does to each kind of hit, printed at the right of its row. */
const ACTION: Record<SearchHitType, string> = {
  service: CHASSIS_TEXT.paletteScope,
  route: CHASSIS_TEXT.paletteFilter,
  trace: CHASSIS_TEXT.paletteOpen,
  issue: CHASSIS_TEXT.paletteIssue,
  view: CHASSIS_TEXT.paletteGo,
};

/**
 * The ⌘K palette (IKN-22), on shadcn's `Command` since IKN-128. The search is the server's
 * (`usePaletteSearch`), so cmdk's own filter is off; the views are matched here, on their labels.
 * Picking a service scopes, a route filters the logs, a trace or an issue opens, a view navigates.
 * Each open starts from an empty box: a palette that reopened on the last search would answer a
 * question from ten minutes ago.
 */
export const CommandPalette = () => {
  const { open, hide } = usePalette();
  useModalOpen(open);
  const [term, setTerm] = useState("");
  const { state, setValue } = useLogQueryState();
  const [, selectService] = useSelectedService();
  const openTrace = useOpenTrace();
  const [, openIssue] = useOpenIssue();
  const router = useRouter();
  const pathname = usePathname();
  const { hits, loading, failed } = usePaletteSearch(term, state.bounds, open);

  const needle = term.trim().toLowerCase();
  const views: SearchHit[] =
    needle.length === 0
      ? []
      : SHELL_VIEWS.filter((view) => view.label.toLowerCase().includes(needle)).map((view) => ({
          type: "view" as const,
          label: view.label,
          value: view.href,
          hint: null,
        }));
  const results = [...hits, ...views];

  const close = () => {
    hide();
    setTerm("");
  };

  const act = (hit: SearchHit) => {
    close();
    switch (hit.type) {
      case "service":
        selectService(hit.value);
        break;
      case "route":
        setValue("route", hit.value);
        break;
      case "trace":
        openTrace(hit.value);
        break;
      case "issue":
        openIssue(hit.value);
        break;
      case "view":
        router.push(hit.value);
        break;
    }
    // A scope or a route filter acts on the log list: take the reader there if they are elsewhere.
    const needsLogView = hit.type !== "view" && hit.type !== "issue";
    if (needsLogView && !LOG_QUERY_VIEWS.includes(pathname.replace(/\/+$/, ""))) router.push(ROUTES.logs);
  };

  const status = failed
    ? CHASSIS_TEXT.paletteFailed
    : loading
      ? null
      : needle.length === 0
        ? CHASSIS_TEXT.palettePrompt
        : CHASSIS_TEXT.paletteEmpty;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent
        className="top-[20%] translate-y-0 overflow-hidden border-ink-800 bg-popover p-0 sm:max-w-xl"
        showCloseButton={false}
        data-testid="palette"
      >
        <DialogTitle className="sr-only">{CHASSIS_TEXT.paletteTitle}</DialogTitle>
        <DialogDescription className="sr-only">{CHASSIS_TEXT.paletteHint}</DialogDescription>
        <Command
          shouldFilter={false}
          className="bg-transparent"
        >
          <CommandInput
            value={term}
            onValueChange={setTerm}
            placeholder={CHASSIS_TEXT.palettePlaceholder}
            aria-label={CHASSIS_TEXT.paletteTitle}
            data-testid="palette-input"
          />
          <CommandList
            className="ik-scroll max-h-80 overflow-y-auto"
            data-testid="palette-results"
          >
            {results.map((hit) => (
              <CommandItem
                key={`${hit.type}:${hit.value}`}
                value={`${hit.type}:${hit.value}`}
                onSelect={() => act(hit)}
                className="gap-2 text-xs"
                data-testid="palette-row"
                data-type={hit.type}
                data-value={hit.value}
              >
                <span className="w-14 flex-none font-mono text-micro text-slate-500 uppercase">{hit.type}</span>
                <span className="min-w-0 flex-1 truncate text-slate-200">{hit.label}</span>
                {hit.hint ? <span className="flex-none font-mono text-micro text-slate-500">{hit.hint}</span> : null}
                <span className="w-12 flex-none text-right font-mono text-micro text-slate-500">
                  {ACTION[hit.type]}
                </span>
              </CommandItem>
            ))}
            <CommandEmpty
              className="px-3 py-4 text-xs text-slate-500"
              data-testid="palette-status"
            >
              {status ?? <LoadingNote>{CHASSIS_TEXT.paletteSearching}</LoadingNote>}
            </CommandEmpty>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
};
