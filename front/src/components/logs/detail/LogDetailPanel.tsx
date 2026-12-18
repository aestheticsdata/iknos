"use client";

import { DetailActions } from "@components/logs/detail/DetailActions";
import { DetailMeta } from "@components/logs/detail/DetailMeta";
import { JsonBlock } from "@components/logs/detail/JsonBlock";
import { SimilarSection } from "@components/logs/detail/SimilarSection";
import { TraceSection } from "@components/logs/detail/TraceSection";
import { WhoisSection } from "@components/logs/detail/WhoisSection";
import { LEVEL_INK } from "@components/logs/levelInk";
import { Button } from "@components/ui/button";
import { severityOf } from "@lib/logTypes";
import { cn } from "@lib/utils";
import { timeOfDay } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { LOGS_TEXT } from "@text/logs";
import { ArrowLeft, X } from "lucide-react";
import { useState } from "react";

import type { LogDetailPanelProps } from "@components/logs/detail/interfaces/detailTypes";

/**
 * The log line's detail panel (IKN-129, `01-logs.png`), in the handoff's order: header, message,
 * meta grid, IP · whois, trace, same message · 24 h, the ECS event, the actions. Beside the list
 * from 768 px; full screen with a back button under it (`17-mobile-event-detail.png`).
 */
export const LogDetailPanel = ({ row, fetch, onClose, onOpenTrace, onOpenIssue }: LogDetailPanelProps) => {
  const { tz } = useZone();
  const [whoisOpen, setWhoisOpen] = useState(false);
  const severity = severityOf(row.level);
  const ink = LEVEL_INK[severity];

  return (
    <aside
      className="ik-scroll fixed inset-0 z-40 flex animate-in flex-col gap-3 overflow-y-auto bg-ink-950 p-4 md:static md:z-auto md:w-panel md:flex-none md:border-l md:border-ink-800 lg:w-panel-wide"
      aria-label={row.message}
      data-testid="detail-panel"
    >
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-slate-400 md:hidden"
          onClick={onClose}
          aria-label={LOGS_TEXT.backToList}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
        <span className={cn("rounded-md border px-1.5 py-0.5 font-mono text-micro uppercase", ink.chip)}>
          {row.levelName}
          {row.statusCode !== null ? ` · ${row.statusCode}` : ""}
        </span>
        <span className="flex-1 font-mono text-xs text-slate-400 tabular-nums">{timeOfDay(row.ts, tz)}</span>
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 text-slate-400 md:inline-flex"
          onClick={onClose}
          aria-label={LOGS_TEXT.closePanel}
          data-testid="row-detail-close"
        >
          <X aria-hidden="true" />
        </Button>
      </header>

      <div className="flex flex-col gap-1">
        <span className="font-mono text-xs text-slate-400">{row.service}</span>
        <h2 className="font-display text-lg leading-snug font-semibold break-words text-slate-50">{row.message}</h2>
      </div>

      <DetailMeta
        row={row}
        whoisOpen={whoisOpen}
        onToggleWhois={() => setWhoisOpen((open) => !open)}
        onOpenTrace={onOpenTrace}
      />
      {row.clientIp ? (
        <WhoisSection
          ip={row.clientIp}
          open={whoisOpen}
          onOpenChange={setWhoisOpen}
        />
      ) : null}
      {row.traceId ? (
        <TraceSection
          traceId={row.traceId}
          onOpenTrace={onOpenTrace}
        />
      ) : null}
      <SimilarSection
        row={row}
        onOpenIssue={onOpenIssue}
      />
      <section className="flex flex-col gap-1.5">
        <span className="text-xs text-slate-400">{LOGS_TEXT.jsonSection}</span>
        {fetch.error ? <span className="text-xs text-red-400">{fetch.error}</span> : null}
        <JsonBlock value={fetch.detail ?? row} />
      </section>
      <div className="sticky bottom-0 -mx-4 mt-auto border-t border-ink-800 bg-ink-950 px-4 pt-3 pb-1 md:static md:mx-0 md:border-0 md:p-0">
        <DetailActions
          row={row}
          onOpenIssue={onOpenIssue}
        />
      </div>
    </aside>
  );
};
