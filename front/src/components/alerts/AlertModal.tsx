"use client";

import { Button } from "@components/legacyUi/Button";
import { Modal } from "@components/legacyUi/Modal";
import { Pending } from "@components/legacyUi/Pending";
import { TONE_TEXT } from "@components/legacyUi/surface";
import { formatDuration, formatValue, openFor, SEVERITY_TONE } from "@lib/alertFormat";
import { useTimeRange } from "@lib/chassisState";
import { logsHref } from "@lib/logsHref";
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
 * **No `closeOnBackdropClick`.** `Modal.tsx` turned that default off for exactly these callers:
 * this pane carries three real actions, and a stray click beside the card should not be one of
 * them. Derived-open rather than `{open && <Modal/>}`, or the 200 ms exit never plays.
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

  // Close first, then act (IKN-82). The detail is not polled, so a modal left open still shows the alert as
  // firing with its three buttons live, and every further click posts again and stacks another
  // toast. The claim already takes the row out of the list; a refusal puts it back with an error.
  const run = (target: AlertRow, action: AlertAction) => {
    onClose();
    act(target.id, action);
  };

  return (
    <Modal
      open={id !== null}
      onClose={onClose}
      tag={ALERTS_TEXT.tag}
      title={alert?.title ?? ALERTS_TEXT.title}
      hint={
        evalIntervalMs === null
          ? ALERTS_TEXT.hint
          : `${ALERTS_TEXT.hint} ${ALERTS_TEXT.cadence(Math.round(evalIntervalMs / 1000))}`
      }
      testId="alert-modal"
      actions={
        alert && alert.resolvedAt === null ? (
          // All three POST, and none of them is drawn on a resolved alert — so on the fixture
          // fleet this footer is absent altogether, and a storyboard closes with Esc.
          <>
            <Button
              variant="quiet"
              onClick={() => run(alert, "silence")}
              data-testid="alert-silence"
            >
              {ALERTS_TEXT.silence}
            </Button>
            <Button
              variant="quiet"
              onClick={() => run(alert, "ack")}
              data-testid="alert-acknowledge"
            >
              {ALERTS_TEXT.ack}
            </Button>
            <Button
              onClick={() => run(alert, "resolve")}
              data-testid="alert-resolve"
            >
              {ALERTS_TEXT.resolve}
            </Button>
          </>
        ) : undefined
      }
    >
      {detail.loading ? (
        <p className="text-row text-chassis-text-dim">
          <Pending>{ALERTS_TEXT.loading}</Pending>
        </p>
      ) : detail.error !== null || alert === null ? (
        <p className={cn("text-row", TONE_TEXT.chassis.error)}>{detail.error ?? ALERTS_TEXT.failed}</p>
      ) : (
        <Body
          alert={alert}
          range={range}
          band={history.data}
        />
      )}
    </Modal>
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
        <p className="text-kicker tracking-kicker text-chassis-text-dim uppercase">{ALERTS_TEXT.ruleLabel}</p>
        <p className="mt-0.5 text-ui break-all text-chassis-text-bright">{alert.expr}</p>
      </div>

      <dl className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Tile
          label={ALERTS_TEXT.tileState}
          tile="state"
        >
          <span className={TONE_TEXT.chassis[tone]}>{ALERTS_TEXT.states[alert.state]}</span>{" "}
          <span className="text-chassis-text-dim">{formatDuration(openFor(alert, now))}</span>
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
        <p className="mb-1 text-kicker tracking-kicker text-chassis-text-dim uppercase">{ALERTS_TEXT.historyTitle}</p>
        {band === null ? (
          <p className="text-micro text-chassis-text-dim">
            <Pending>{ALERTS_TEXT.loading}</Pending>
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
        className="text-row text-chassis-text-muted underline underline-offset-2 transition-colors duration-150 ease-out hover:text-chassis-text-bright"
        data-testid="alert-open-logs"
      >
        {ALERTS_TEXT.openLogs}
      </Link>
    </div>
  );
};

/**
 * `tile` is the tile's key for the demo film — `state`, `service` — never its label. Scope by
 * the open dialog: `Modal` keeps this body in a closed one too.
 */
const Tile = ({ label, tile, children }: { label: string; tile?: string; children: React.ReactNode }) => (
  <div
    className="min-w-0 rounded-chip border border-chassis-border bg-chassis-inset px-2 py-1.5"
    data-testid="alert-tile"
    data-tile={tile}
  >
    <dt className="text-kicker tracking-kicker text-chassis-text-dim uppercase">{label}</dt>
    <dd className="truncate text-row text-chassis-text-bright">{children}</dd>
  </div>
);
