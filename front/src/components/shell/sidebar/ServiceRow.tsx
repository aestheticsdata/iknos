"use client";

import { Sparkline } from "@components/charts/kit/Sparkline";
import { HEALTH_DOT, HEALTH_LINE } from "@components/shell/sidebar/healthInk";
import { foldSum } from "@lib/charts/barGeometry";
import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";
import { togglePinned } from "@lib/pinnedServices";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { Cog, Monitor, Pin, PinOff, Server } from "lucide-react";

import type { ServiceRowProps } from "@components/shell/interfaces/shellTypes";
import type { ServiceKind } from "@lib/interfaces/serviceGroupTypes";

const KIND_ICON: Record<ServiceKind, typeof Monitor> = {
  [SERVICE_KIND.front]: Monitor,
  [SERVICE_KIND.api]: Server,
  [SERVICE_KIND.worker]: Cog,
};

/** Sixty minutes folded to twenty points: a 30 px line has no room for sixty. */
const SPARK_FOLD = 3;

/**
 * One service, 24 px (IKN-143): type icon, truncated name, 30 px sparkline, health dot. A right-click
 * pins or unpins it; the pin button that shows on hover does the same for the keyboard and touch.
 */
export const ServiceRow = ({ item, selected, onSelect, pinned }: ServiceRowProps) => {
  const { service, label, kind } = item;
  const Icon = KIND_ICON[kind];
  const status = service.health?.status;
  const PinIcon = pinned ? PinOff : Pin;

  return (
    <li className="group/row relative">
      <button
        type="button"
        onClick={() => onSelect(service.name)}
        onContextMenu={(event) => {
          event.preventDefault();
          togglePinned(service.name);
        }}
        aria-label={SHELL_TEXT.openService(service.name)}
        title={SHELL_TEXT.pinHint}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "flex h-6 w-full items-center gap-2 rounded-md pr-1 pl-1.5 text-left text-ui text-slate-300 transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200",
          selected && "bg-cyan-950 text-slate-50",
          !service.enabled && "opacity-60",
        )}
        data-testid="rail-service"
        data-service={service.name}
      >
        <Icon
          className="size-3 flex-none text-slate-400"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">
          {label}
          {!service.enabled ? (
            <span className="ml-1.5 font-mono text-micro text-slate-500">{SHELL_TEXT.paused}</span>
          ) : null}
          {status ? <span className="sr-only"> — {SHELL_TEXT.healthWord[status] ?? status}</span> : null}
        </span>
        <Sparkline
          values={foldSum(service.sparkline, SPARK_FOLD)}
          color={status ? HEALTH_LINE[status] : HEALTH_LINE.ok}
          className="h-3 w-7.5 flex-none transition-opacity duration-150 group-hover/row:opacity-0"
        />
        <span
          className={cn("size-1.5 flex-none rounded-full", status ? HEALTH_DOT[status] : "bg-transparent")}
          aria-hidden="true"
        />
      </button>
      <button
        type="button"
        onClick={() => togglePinned(service.name)}
        aria-label={pinned ? SHELL_TEXT.unpin(service.name) : SHELL_TEXT.pin(service.name)}
        className="absolute top-1/2 right-4 grid size-5 -translate-y-1/2 place-items-center rounded-sm text-slate-500 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 hover:text-slate-200 focus-visible:opacity-100"
        data-testid="rail-pin"
      >
        <PinIcon
          className="size-3"
          aria-hidden="true"
        />
      </button>
    </li>
  );
};
