import type { AlertState } from "./alert-row";

/**
 * The alerts screen's reads and the silence choices (IKN-134).
 */

/** What the Silence menu offers; "until resolved" lasts for this episode of the alert. */
export const SILENCE_DURATION = {
  m15: "15m",
  h1: "1h",
  h4: "4h",
  h24: "24h",
  untilResolved: "until-resolved",
} as const;

export type SilenceDuration = (typeof SILENCE_DURATION)[keyof typeof SILENCE_DURATION];

/** One stretch of an alert firing; `to` is null while it still fires. */
export type FiringPeriod = { alertId: number; severity: string; title: string; from: string; to: string | null };

export type TimelineRow = { service: string; periods: FiringPeriod[] };

/** Firing periods per service over a window (the screen's 7-day timeline). */
export type AlertTimeline = { from: string; to: string; rows: TimelineRow[] };

/** How an alert's chart is drawn: a value against its threshold, or a state strip. */
export const SERIES_KIND = { value: "value", state: "state" } as const;

export type SeriesKind = (typeof SERIES_KIND)[keyof typeof SERIES_KIND];

export type StateSegment = { from: string; to: string; state: AlertState | "ok" };

/**
 * An alert's last 24 h. `points` are the values the engine recorded with each transition plus the
 * current one — the engine keeps no per-pass series, so a value chart is a step line through them.
 */
export type AlertSeries = {
  kind: SeriesKind;
  from: string;
  to: string;
  threshold: number | null;
  unit: string | null;
  points: { ts: string; value: number }[];
  segments: StateSegment[];
};

/** One registered rule, read-only (the Rules tab). */
export type AlertRuleRow = {
  key: string;
  title: string;
  expr: string;
  severity: string;
  threshold: number | null;
  unit: string | null;
  forMs: number;
  /** Services that raised it inside the log retention. */
  services: string[];
  lastFiredAt: string | null;
  /** Alerts of this rule firing now. */
  firing: number;
};
