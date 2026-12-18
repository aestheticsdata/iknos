"use client";

import { MISSING } from "@lib/missing";
import { cn } from "@lib/utils";
import { LOGS_TEXT } from "@text/logs";

import type { DetailMetaProps } from "@components/logs/detail/interfaces/detailTypes";

const CARD = "flex min-w-0 flex-col gap-1 rounded-lg border border-ink-800 bg-ink-900 px-3 py-2 text-left";
const LABEL = "text-micro text-slate-500";
const VALUE = "truncate font-mono text-xs text-slate-200";

/**
 * The detail panel's 2 × 2 grid (IKN-129): route, duration, IP, trace. The IP card opens the whois
 * section; the trace card opens the waterfall. A field the line did not carry is the slate dash.
 */
export const DetailMeta = ({ row, whoisOpen, onToggleWhois, onOpenTrace }: DetailMetaProps) => {
  const route = row.route ? [row.httpMethod, row.route].filter(Boolean).join(" ") : null;
  const slow = row.durationMs !== null && row.durationMs >= 1000;

  return (
    <div className="grid grid-cols-2 gap-2">
      <div className={CARD}>
        <span className={LABEL}>{LOGS_TEXT.panelMeta.route}</span>
        <span className={cn(VALUE, !route && "text-slate-500")}>{route ?? MISSING}</span>
      </div>
      <div className={CARD}>
        <span className={LABEL}>{LOGS_TEXT.panelMeta.duration}</span>
        <span className={cn(VALUE, slow && "text-red-400", row.durationMs === null && "text-slate-500")}>
          {row.durationMs === null ? MISSING : `${row.durationMs.toLocaleString("en")} ms`}
        </span>
      </div>
      {row.clientIp ? (
        <button
          type="button"
          onClick={onToggleWhois}
          aria-expanded={whoisOpen}
          className={cn(CARD, "transition-colors duration-150 hover:border-slate-700", whoisOpen && "border-cyan-900")}
          data-testid="detail-ip"
        >
          <span className={LABEL}>{LOGS_TEXT.panelMeta.ip}</span>
          <span className={VALUE}>{row.clientIp}</span>
        </button>
      ) : (
        <div className={CARD}>
          <span className={LABEL}>{LOGS_TEXT.panelMeta.ip}</span>
          <span className={cn(VALUE, "text-slate-500")}>{MISSING}</span>
        </div>
      )}
      {row.traceId ? (
        <button
          type="button"
          onClick={() => row.traceId && onOpenTrace(row.traceId)}
          className={cn(CARD, "transition-colors duration-150 hover:border-slate-700")}
          data-testid="row-detail-trace"
        >
          <span className={LABEL}>{LOGS_TEXT.panelMeta.trace}</span>
          <span className={cn(VALUE, "text-cyan-400 underline underline-offset-2")}>{row.traceId.slice(0, 8)}</span>
        </button>
      ) : (
        <div className={CARD}>
          <span className={LABEL}>{LOGS_TEXT.panelMeta.trace}</span>
          <span className={cn(VALUE, "text-slate-500")}>{MISSING}</span>
        </div>
      )}
    </div>
  );
};
