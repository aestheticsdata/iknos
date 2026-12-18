"use client";

import { AlertsEmpty } from "@components/alerts/AlertsEmpty";
import { AlertScreenCard } from "@components/alerts/card/AlertScreenCard";
import { RulesTable } from "@components/alerts/rules/RulesTable";
import { SEVERITY_CHIP } from "@components/alerts/severityInk";
import { FiringTimeline } from "@components/alerts/timeline/FiringTimeline";
import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { ErrorState } from "@components/states/ErrorState";
import { useAlertSeverity, useAlertTab, useAlertView } from "@lib/alertState";
import { ALERT_VIEWS, SEVERITIES } from "@lib/alertTypes";
import { useSelectedService } from "@lib/chassisState";
import { ALERT_TAB } from "@lib/interfaces/alertScreenTypes";
import { useAlertCounts } from "@lib/useAlertCounts";
import { useAlerts } from "@lib/useAlerts";
import { cn } from "@lib/utils";
import { ALERTS_TEXT } from "@text/alerts";
import { useState } from "react";

import type { AlertsTabButtonProps } from "@components/alerts/interfaces/alertsScreenTypes";

const PAGE = 50;
const CEILING = 200;

/**
 * The alerts screen (IKN-134, `06-alerts.png`): state tabs and a read-only Rules tab, severity
 * chips with what needs attention, the 7-day firing timeline, then one card per alert with its
 * chart and its actions. Scoped by the rail like every view. The full alert still opens from
 * `?alert=` on the chassis.
 */
export const AlertsView = () => {
  const [service] = useSelectedService();
  const [tab, setTab] = useAlertTab();
  const [view, setView] = useAlertView();
  const [severity, setSeverity] = useAlertSeverity();
  const [limit, setLimit] = useState(PAGE);
  const counts = useAlertCounts().counts;
  const rules = tab === ALERT_TAB.rules;

  const alerts = useAlerts(service, view, { severity, limit });
  const rows = alerts.rows;
  const hasMore = alerts.data !== null && alerts.data.nextCursor !== null;
  const capped = hasMore && limit >= CEILING;
  const now = Date.now();

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="alerts-view"
    >
      <header className="flex flex-none flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{ALERTS_TEXT.title}</h1>
        <fieldset
          aria-label={ALERTS_TEXT.segmentLabel}
          className="flex items-center gap-1 rounded-lg border border-ink-800 bg-ink-900 p-0.5"
        >
          {ALERT_VIEWS.map((one) => (
            <TabButton
              key={one}
              active={!rules && view === one}
              onPick={() => {
                void setTab(null);
                setView(one);
                setLimit(PAGE);
              }}
              data-testid="alerts-state"
              data-state={one}
            >
              {ALERTS_TEXT.segments[one]}
            </TabButton>
          ))}
          <TabButton
            active={rules}
            onPick={() => void setTab(ALERT_TAB.rules)}
            data-testid="alerts-state"
            data-state={ALERT_TAB.rules}
          >
            {ALERTS_TEXT.rulesTab}
          </TabButton>
        </fieldset>

        {!rules && (
          <fieldset
            aria-label={ALERTS_TEXT.severityLabel}
            className="ml-auto flex flex-wrap items-center gap-1.5"
          >
            {SEVERITIES.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={severity === level}
                onClick={() => setSeverity(severity === level ? null : level)}
                className={cn(
                  "rounded-md border px-2 py-0.5 font-mono text-xs transition-opacity duration-150",
                  SEVERITY_CHIP[level],
                  severity !== null && severity !== level && "opacity-40",
                )}
                data-testid="alerts-severity"
                data-severity={level}
              >
                {level}
                {counts !== null && <span className="ml-1.5 tabular-nums">{counts[level]}</span>}
              </button>
            ))}
          </fieldset>
        )}
      </header>

      {rules ? (
        <RulesTable />
      ) : (
        <>
          <FiringTimeline />
          {rows.length === 0 ? (
            alerts.loading ? (
              <ChartSkeleton className="h-48" />
            ) : alerts.error !== null ? (
              <ErrorState
                title={alerts.error}
                onRetry={alerts.reload}
                retryLabel={ALERTS_TEXT.retry}
                copyLabel={ALERTS_TEXT.retry}
                className="p-6"
              />
            ) : (
              <AlertsEmpty
                message={ALERTS_TEXT.emptyTable(ALERTS_TEXT.segments[view], service)}
                good={view === ALERT_VIEWS[0]}
                onSeeRules={() => void setTab(ALERT_TAB.rules)}
              />
            )
          ) : (
            <div
              className="grid grid-cols-site-cards gap-3"
              data-testid="alerts-scroll"
            >
              {rows.map((row) => (
                <AlertScreenCard
                  key={row.id}
                  alert={row}
                  now={now}
                />
              ))}
            </div>
          )}
          {capped ? (
            <p className="text-xs text-slate-500">{ALERTS_TEXT.loadMore}</p>
          ) : (
            hasMore && (
              <button
                type="button"
                onClick={() => setLimit((n) => Math.min(n + PAGE, CEILING))}
                className="self-start text-xs text-slate-400 transition-colors duration-150 ease-out hover:text-slate-100"
                data-testid="alerts-load-more"
              >
                {ALERTS_TEXT.loadMore}
              </button>
            )
          )}
        </>
      )}
    </div>
  );
};

const TabButton = ({ active, onPick, children, ...rest }: AlertsTabButtonProps) => (
  <button
    type="button"
    onClick={onPick}
    aria-pressed={active}
    className={cn(
      "rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-out",
      active ? "bg-ink-800 text-slate-50" : "text-slate-400 hover:text-slate-100",
    )}
    {...rest}
  >
    {children}
  </button>
);
