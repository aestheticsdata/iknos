"use client";

import { AlertSeriesChart } from "@components/alerts/card/AlertSeriesChart";
import { SilenceMenu } from "@components/alerts/card/SilenceMenu";
import { SEVERITY_CHIP } from "@components/alerts/severityInk";
import { Button } from "@components/ui/button";
import { formatDuration, formatValue, openFor } from "@lib/alertFormat";
import { useOpenAlert } from "@lib/alertState";
import { useTimeRange } from "@lib/chassisState";
import { logsHref } from "@lib/logsHref";
import { useAlertSeries } from "@lib/useAlertScreen";
import { useAlertActions } from "@lib/useAlerts";
import { cn } from "@lib/utils";
import { ALERTS_TEXT } from "@text/alerts";
import Link from "next/link";

import type { AlertScreenCardProps } from "@components/alerts/interfaces/alertsScreenTypes";

/** Logs from a little before the alert opened: the cause usually precedes the breach. */
const LEAD_MS = 15 * 60_000;

/**
 * One alert on the alerts screen (IKN-134, `06-alerts.png`): severity chip, firing-for, service,
 * the expression verbatim, the current reading against its threshold, the 24 h chart, then
 * Acknowledge / Silence ▾ / Open logs. The title opens the full alert (`?alert=`).
 */
export const AlertScreenCard = ({ alert, now }: AlertScreenCardProps) => {
  const series = useAlertSeries(alert.id);
  const run = useAlertActions();
  const [, openAlert] = useOpenAlert();
  const [range] = useTimeRange();
  const opened = Date.parse(alert.firedAt ?? alert.openedAt);

  return (
    <article
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4 transition-colors duration-150"
      data-testid="alert-card"
      data-alert-id={alert.id}
      data-rule={alert.ruleKey}
    >
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={cn(
            "rounded-md border px-1.5 py-0.5 font-mono text-micro uppercase",
            SEVERITY_CHIP[alert.severity],
          )}
        >
          {alert.severity}
        </span>
        <span className="font-mono text-slate-400 tabular-nums">
          {ALERTS_TEXT.states[alert.state]} · {ALERTS_TEXT.since(formatDuration(openFor(alert, now)))}
        </span>
        <span className="ml-auto truncate font-mono text-slate-400">{alert.service}</span>
      </header>

      <button
        type="button"
        onClick={() => openAlert(alert.id)}
        data-testid="alert-open"
        className="text-left font-display text-base font-semibold text-slate-50 transition-colors duration-150 hover:text-cyan-300"
      >
        {alert.title}
      </button>
      <code className="rounded-md bg-ink-950 px-2 py-1.5 font-mono text-xs break-all text-slate-300">{alert.expr}</code>

      <div className="flex items-baseline gap-3 font-mono text-xs tabular-nums">
        <span className="text-lg text-slate-50">{formatValue(alert.value, alert.unit)}</span>
        {alert.threshold !== null && (
          <span className="text-slate-500">{ALERTS_TEXT.threshold(formatValue(alert.threshold, alert.unit))}</span>
        )}
      </div>

      <AlertSeriesChart
        alert={alert}
        series={series.data}
      />

      <footer className="flex flex-wrap items-center gap-2">
        {alert.ackedAt === null && alert.resolvedAt === null && (
          <Button
            size="sm"
            className="text-xs"
            onClick={() => void run(alert.id, "ack")}
            data-testid="alert-ack"
          >
            {ALERTS_TEXT.ack}
          </Button>
        )}
        {alert.resolvedAt === null && <SilenceMenu onSilence={(duration) => void run(alert.id, "silence", duration)} />}
        <Link
          href={logsHref({
            range,
            values: { service: alert.service },
            bounds: {
              from: new Date(opened - LEAD_MS).toISOString(),
              to: (alert.resolvedAt === null ? new Date(now) : new Date(alert.resolvedAt)).toISOString(),
            },
          })}
          className="ml-auto text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 hover:underline"
          data-testid="alert-open-logs"
        >
          {ALERTS_TEXT.openLogsShort}
        </Link>
      </footer>
    </article>
  );
};
