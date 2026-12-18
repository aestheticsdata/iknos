export const DISK_INK = { ok: "ok", warning: "warning", critical: "critical" } as const;

import { HOST_TEXT } from "@text/host";

import type { HostThresholds } from "@lib/interfaces/hostTypes";

/**
 * `84.6` — one decimal, always.
 *
 * Not `formatPercent`, which rounds past ten to whole numbers: 84.6 % printed as `85` beside a line
 * at 85 % would look like a breach the bar is not showing. One decimal is also what `htop` prints.
 */
export const formatHostPct = (pct: number | null): string =>
  pct === null || !Number.isFinite(pct) ? HOST_TEXT.absent : pct.toFixed(1);

/** `0.42` — the two decimals `uptime` and `htop` print a load average at. */
export const formatLoad = (load: number): string => (Number.isFinite(load) ? load.toFixed(2) : HOST_TEXT.absent);

/**
 * Where a disk bar stands against the `disk_space` rule's own lines (IKN-141): amber from the
 * warning line, red from the critical one.
 */
export const diskInk = (pct: number, thresholds: HostThresholds) =>
  pct >= thresholds.criticalPct ? DISK_INK.critical : pct >= thresholds.warnPct ? DISK_INK.warning : DISK_INK.ok;
