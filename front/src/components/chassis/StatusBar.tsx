"use client";

import { HostBadges } from "@components/chassis/host/HostBadges";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { useChromeMode } from "@lib/commandState";
import { formatDuration } from "@lib/duration";
import { formatCount } from "@lib/format";
import { ROUTES } from "@lib/routes";
import { useAlertCounts } from "@lib/useAlertCounts";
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
  const { count, tookMs } = useViewStatus();
  const { total: firing } = useAlertCounts();

  /*
   * Theme D (IKN-128, `ANSWERS.md` §4): 28 px, mono 10.5 px, from 1024 px only. The tail moved to
   * the top bar's LIVE. The host badges sit here, at the right, until the Hosts screen (IKN-141)
   * takes over the machine panel they open.
   */
  return (
    <footer
      className="hidden h-statusbar flex-none items-center gap-3 border-t border-ink-800 bg-ink-950 px-4 font-mono text-row text-slate-500 lg:flex"
      data-testid="status-bar"
    >
      {/* Every cell's text is live, so a cell is addressed by `data-cell`, never by what it says. */}
      <span
        className="rounded-sm bg-cyan-950 px-1.5 text-cyan-400 transition-colors duration-150"
        data-testid="status-cell"
        data-cell="mode"
      >
        {mode === "MODAL" ? CHASSIS_TEXT.modeModal : CHASSIS_TEXT.modeNormal}
      </span>
      <span
        className="text-slate-400"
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
          <Link
            href={ROUTES.alerts}
            title={CHASSIS_TEXT.alertsCounterHint}
            data-testid="status-alerts-link"
            className="text-red-400 tabular-nums transition-colors duration-150 hover:text-red-300"
          >
            {CHASSIS_TEXT.alertsCounter(firing)}
          </Link>
        </>
      )}

      <span
        className="ml-auto hidden xl:inline"
        data-testid="status-cell"
        data-cell="keys"
      >
        {CHASSIS_TEXT.keyLegend}
      </span>
      <span className="ml-auto flex xl:ml-0">
        <HostBadges />
      </span>
    </footer>
  );
};

const Divider = () => (
  <span
    aria-hidden
    className="text-ink-800"
  >
    │
  </span>
);
