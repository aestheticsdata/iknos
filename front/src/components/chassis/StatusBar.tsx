"use client";

import { Tooltip } from "@components/legacyUi/Tooltip";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { useChromeMode } from "@lib/commandState";
import { formatDuration } from "@lib/duration";
import { formatCount } from "@lib/format";
import { ROUTES } from "@lib/routes";
import { useAlertCounts } from "@lib/useAlertCounts";
import { cn } from "@lib/utils";
import { useViewStatus } from "@lib/viewStatus";
import { CHASSIS_TEXT } from "@text/chassis";
import Link from "next/link";

/**
 * The status bar — IKN-22 §3.
 *
 * The mockup's row reads `NORMAL │ pfa │ tail on │ 10 464 ev / 1h │ q 38ms │ 1 alert │ keys`, and
 * every cell is now fillable. The alert count arrived with IKN-15 and is still absent at zero,
 * for the reason it was absent before it existed: a permanent `0 alerts` is not reassurance, it is
 * a claim nobody has checked.
 *
 * It is also the bar's **only interactive cell**, and the first there has ever been. It reads the
 * same number as the rail's badge from the same chassis-wide poll, which is what makes IKN-15's
 * "one source, two displays" structural rather than two hooks that happen to agree.
 *
 * The three that describe the view are published by it rather than hoisted up here (see
 * `viewStatus`), so they simply disappear on a page that has no log list — which is honest, and is
 * why they are `null`-able rather than defaulted.
 *
 * `q 38ms` is the cell that earns the bar its place. It is the server's own measurement around the
 * database call, so a query that has quietly become slow is visible without anyone having gone
 * looking for it — which on a tool whose whole subject is other people's latency is the least it
 * can do about its own.
 */
export const StatusBar = () => {
  const [service] = useSelectedService();
  const [range] = useTimeRange();
  const mode = useChromeMode();
  const { live, count, tookMs } = useViewStatus();
  const { total: firing } = useAlertCounts();

  return (
    <footer
      className="flex h-6 flex-none items-center gap-3 border-t border-chassis-border bg-chassis-surface px-3.5 text-kicker tracking-control text-chassis-text-dim"
      data-testid="status-bar"
    >
      {/* Every cell's text is live — the mode flips under a modal, the count and the query time move
          with each fetch — so a cell is addressed by `data-cell`, never by what it currently says. */}
      {/* The mode is what tells you why `j` just did nothing: a modal has the keyboard. */}
      <span
        className="text-chassis-text-muted"
        data-testid="status-cell"
        data-cell="mode"
      >
        {mode === "MODAL" ? CHASSIS_TEXT.modeModal : CHASSIS_TEXT.modeNormal}
      </span>
      <Divider />
      <span
        data-testid="status-cell"
        data-cell="scope"
      >
        {service ?? CHASSIS_TEXT.allServices}
      </span>
      <Divider />
      <span
        data-testid="status-cell"
        data-cell="range"
      >
        {range}
      </span>

      {live !== null && (
        <>
          <Divider />
          <span
            className={cn("transition-colors duration-150 ease-out", live && "text-chassis-accent")}
            data-testid="status-cell"
            data-cell="tail"
          >
            {live ? CHASSIS_TEXT.tailOn : CHASSIS_TEXT.tailOff}
          </span>
        </>
      )}

      {count !== null && (
        <>
          <Divider />
          <span
            className="tabular-nums"
            data-testid="status-cell"
            data-cell="events"
          >
            {CHASSIS_TEXT.events(formatCount(count), range)}
          </span>
        </>
      )}

      {tookMs !== null && (
        <>
          <Divider />
          <span
            className="tabular-nums"
            data-testid="status-cell"
            data-cell="query"
          >
            {CHASSIS_TEXT.queryTime(formatDuration(tookMs))}
          </span>
        </>
      )}

      {firing !== null && firing > 0 && (
        <>
          <Divider />
          <Tooltip
            mode="hover"
            content={CHASSIS_TEXT.alertsCounterHint}
          >
            <Link
              href={ROUTES.alerts}
              data-testid="status-alerts-link"
              className="text-chassis-error tabular-nums transition-[filter] duration-150 ease-out hover:brightness-125"
            >
              {CHASSIS_TEXT.alertsCounter(firing)}
            </Link>
          </Tooltip>
        </>
      )}

      <span
        className="ml-auto hidden text-chassis-text-dim rail:inline"
        data-testid="status-cell"
        data-cell="keys"
      >
        {CHASSIS_TEXT.keyLegend}
      </span>
    </footer>
  );
};

const Divider = () => (
  <span
    aria-hidden
    className="text-chassis-border-strong"
  >
    │
  </span>
);
