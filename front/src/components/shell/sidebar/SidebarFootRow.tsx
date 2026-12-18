"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { KAFKA_LAG_WARN } from "@lib/collectorTypes";
import { formatCount } from "@lib/format";
import { ROUTES } from "@lib/routes";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useCollectorStatus } from "@lib/useCollector";
import { useLogout } from "@lib/useLogout";
import { cn } from "@lib/utils";
import { SHELL_TEXT } from "@text/shell";
import { LogOut, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/**
 * The compact sidebar's footer (IKN-143), one 30 px line: avatar, the last hour's ingest and the
 * Kafka writer's lag (a link to ingest and storage), sign out. Replaces the ingest card and the
 * profile row. In the icon bar only sign-out stays.
 */
export const SidebarFootRow = () => {
  const { status } = useCollectorStatus();
  const logout = useLogout();
  const [leaving, setLeaving] = useState(false);
  const events = status?.rate?.lines ?? null;
  const lag = status?.pipeline.writerLag ?? null;

  return (
    <div className="flex h-7.5 items-center gap-2 group-data-[collapsible=icon]:justify-center">
      <span
        className="grid size-5 flex-none place-items-center rounded-full bg-ink-800 text-slate-300 group-data-[collapsible=icon]:hidden"
        aria-hidden="true"
      >
        <User className="size-3" />
      </span>
      <Link
        href={ROUTES.ingest}
        aria-label={SHELL_TEXT.footerIngestOpen}
        className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-1 font-mono text-micro text-slate-400 tabular-nums transition-colors duration-150 hover:bg-ink-850 hover:text-slate-200 group-data-[collapsible=icon]:hidden"
        data-testid="ingest-card"
        data-tour={TOUR_ANCHOR.ingest}
      >
        <span
          className={cn(
            "size-1.5 flex-none rounded-full transition-colors duration-200",
            lag === null ? "bg-slate-600" : lag > KAFKA_LAG_WARN ? "bg-amber-400" : "bg-emerald-400",
          )}
          aria-hidden="true"
        />
        <span
          className="truncate"
          data-testid="ingest-reading"
        >
          {events === null
            ? SHELL_TEXT.ingestNothingYet
            : SHELL_TEXT.footerIngest(formatCount(events), lag === null ? "—" : formatCount(lag))}
        </span>
      </Link>
      <button
        type="button"
        disabled={leaving}
        onClick={async () => {
          setLeaving(true);
          await logout();
        }}
        aria-label={SHELL_TEXT.signOut}
        title={SHELL_TEXT.signOut}
        className="grid size-6 flex-none place-items-center rounded-md text-slate-400 transition-[color,background-color,opacity] duration-150 hover:bg-ink-850 hover:text-slate-200 disabled:opacity-50"
        data-testid="logout"
      >
        {leaving ? (
          <LoadingNote>
            <span className="sr-only">{SHELL_TEXT.signingOut}</span>
          </LoadingNote>
        ) : (
          <LogOut
            className="size-3.5"
            aria-hidden="true"
          />
        )}
      </button>
    </div>
  );
};
