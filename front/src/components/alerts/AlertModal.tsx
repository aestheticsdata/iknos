"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { Button } from "@components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@components/ui/dialog";
import { formatDuration, formatValue, openFor, SEVERITY_TONE } from "@lib/alertFormat";
import { useTimeRange } from "@lib/chassisState";
import { useModalOpen } from "@lib/commandState";
import { logsHref } from "@lib/logsHref";
import { TONE, TONE_TEXT } from "@lib/toneInk";
import { useAlertActions, useAlertDetail, useAlertHistory } from "@lib/useAlerts";
import { cn } from "@lib/utils";
import { ALERTS_TEXT } from "@text/alerts";
import Link from "next/link";
import { StateBand } from "./StateBand";

import type { AlertRow } from "@lib/alertTypes";
import type { AlertAction } from "@lib/useAlerts";

/**
 * One alert in full (IKN-15 §2).
 *
 * **No dismiss on an outside click** (`onInteractOutside` is refused): this pane carries three real
 * actions, and a stray click beside the card should not be one of them. Derived-open rather than
 * `{open && <Dialog/>}`, or the exit animation never plays.
 *
 * The hint line carries the truth of the product — nothing is pushed anywhere, you come and look —
 * and the cadence beside it comes **from the payload**, never from a constant in this bundle. The
 * mockup says 15 s where the engine evaluates every 60 s, and that is precisely the kind of number
 * that lies for two years once it is copied.
 */
export const AlertModal = ({
  id,
  evalIntervalMs,
  onClose,
}: {
  id: number | null;
  evalIntervalMs: number | null;
  onClose: () => void;
}) => {
  const detail = useAlertDetail(id);
  const history = useAlertHistory(id);
  const act = useAlertActions();
  const [range] = useTimeRange();

  const alert = detail.data;
  // The status bar reads MODAL and the keymap stands down while this is up (IKN-22).
  useModalOpen(id !== null);

  // Close first, then act (IKN-82). The detail is not polled, so a modal left open still shows the alert as
  // firing with its three buttons live, and every further click posts again and stacks another
  // toast. The claim already takes the row out of the list; a refusal puts it back with an error.
  const run = (target: AlertRow, action: AlertAction) => {
    onClose();
    act(target.id, action);
  };

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        className="gap-0 border-ink-800 bg-ink-900 p-0 font-mono text-slate-100 sm:max-w-modal"
        data-testid="alert-modal"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="flex-row items-baseline gap-2 border-b border-ink-800 px-4 py-3 pr-10">
          <span className="text-kicker tracking-kicker text-slate-500 uppercase">{ALERTS_TEXT.tag}</span>
          <DialogTitle className="font-sans text-sm font-medium text-slate-50">
            {alert?.title ?? ALERTS_TEXT.title}
          </DialogTitle>
        </DialogHeader>
        <div className="px-4 py-3 text-ui">
          {detail.loading ? (
            <p className="text-row text-slate-500">
              <LoadingNote>{ALERTS_TEXT.loading}</LoadingNote>
            </p>
          ) : detail.error !== null || alert === null ? (
            <p className={cn("text-row", TONE_TEXT[TONE.error])}>{detail.error ?? ALERTS_TEXT.failed}</p>
          ) : (
            <Body
              alert={alert}
              range={range}
              band={history.data}
            />
          )}
        </div>
        <DialogFooter className="flex-row items-center gap-3 border-t border-ink-800 px-4 py-3">
          <DialogDescription className="text-micro text-slate-500">
            {evalIntervalMs === null
              ? ALERTS_TEXT.hint
              : `${ALERTS_TEXT.hint} ${ALERTS_TEXT.cadence(Math.round(evalIntervalMs / 1000))}`}
          </DialogDescription>
          <div className="ml-auto flex items-center gap-2">
            {alert && alert.resolvedAt === null ? (
              // All three POST, and none of them is drawn on a resolved alert — so on the fixture
              // fleet this footer is absent altogether, and a storyboard closes with Esc.
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => run(alert, "silence")}
                  data-testid="alert-silence"
                >
                  {ALERTS_TEXT.silence}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => run(alert, "ack")}
                  data-testid="alert-acknowledge"
                >
                  {ALERTS_TEXT.ack}
                </Button>
                <Button
                  type="button"
                  onClick={() => run(alert, "resolve")}
                  data-testid="alert-resolve"
                >
                  {ALERTS_TEXT.resolve}
                </Button>
              </>
            ) : undefined}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Body = ({
  alert,
  range,
  band,
}: {
  alert: AlertRow;
  range: Parameters<typeof logsHref>[0]["range"];
  band: { from: string; to: string; transitions: Parameters<typeof StateBand>[0]["transitions"] } | null;
}) => {
  const tone = SEVERITY_TONE[alert.severity];
  const now = Date.now();

  return (
    <div className="flex flex-col gap-3">
      {/* The expression, given the room the panel could not give it. */}
      <div>
        <p className="text-kicker tracking-kicker text-slate-500 uppercase">{ALERTS_TEXT.ruleLabel}</p>
        <p className="mt-0.5 text-ui break-all text-slate-50">{alert.expr}</p>
      </div>

      <dl className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Tile
          label={ALERTS_TEXT.tileState}
          tile="state"
        >
          <span className={TONE_TEXT[tone]}>{ALERTS_TEXT.states[alert.state]}</span>{" "}
          <span className="text-slate-500">{formatDuration(openFor(alert, now))}</span>
        </Tile>
        <Tile
          label={ALERTS_TEXT.tileService}
          tile="service"
        >
          {alert.service}
        </Tile>
        <Tile
          label={ALERTS_TEXT.tileValue}
          tile="value"
        >
          {formatValue(alert.value, alert.unit)}
        </Tile>
        <Tile
          label={ALERTS_TEXT.tileThreshold}
          tile="threshold"
        >
          {formatValue(alert.threshold, alert.unit)}
        </Tile>
      </dl>

      <div>
        <p className="mb-1 text-kicker tracking-kicker text-slate-500 uppercase">{ALERTS_TEXT.historyTitle}</p>
        {band === null ? (
          <p className="text-micro text-slate-500">
            <LoadingNote>{ALERTS_TEXT.loading}</LoadingNote>
          </p>
        ) : (
          <StateBand
            unit={alert.unit}
            transitions={band.transitions}
            from={band.from}
            to={band.to}
          />
        )}
      </div>

      {/*
       * The link out — what was happening when this fired.
       *
       * Bounded around the alert's own window rather than carrying the reader's range, because the
       * question is about *then*: the log API refuses an unbounded query (IKN-19), and an alert
       * that opened four hours ago is not answered by the last fifteen minutes.
       */}
      <Link
        href={logsHref({
          range,
          values: { service: alert.service, level: "error" },
          bounds: {
            from: new Date(Date.parse(alert.firedAt ?? alert.openedAt) - 5 * 60_000).toISOString(),
            to: new Date(Date.parse(alert.resolvedAt ?? alert.lastSeenAt) + 5 * 60_000).toISOString(),
          },
        })}
        className="text-row text-slate-400 underline underline-offset-2 transition-colors duration-150 ease-out hover:text-slate-50"
        data-testid="alert-open-logs"
      >
        {ALERTS_TEXT.openLogs}
      </Link>
    </div>
  );
};

/**
 * `tile` is the tile's key for the demo film — `state`, `service` — never its label. Scope by
 * the open dialog: a closing one still holds this body while it animates out.
 */
const Tile = ({ label, tile, children }: { label: string; tile?: string; children: React.ReactNode }) => (
  <div
    className="min-w-0 rounded-chip border border-ink-800 bg-ink-950 px-2 py-1.5"
    data-testid="alert-tile"
    data-tile={tile}
  >
    <dt className="text-kicker tracking-kicker text-slate-500 uppercase">{label}</dt>
    <dd className="truncate text-row text-slate-50">{children}</dd>
  </div>
);
