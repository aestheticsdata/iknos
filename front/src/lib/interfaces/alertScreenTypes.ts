import type { AlertState } from "@lib/alertTypes";

/** Mirrors `contracts/alert-screen.ts` (IKN-134): what the Silence menu offers. */
export const SILENCE_DURATION = {
  m15: "15m",
  h1: "1h",
  h4: "4h",
  h24: "24h",
  untilResolved: "until-resolved",
} as const;

export type SilenceDuration = (typeof SILENCE_DURATION)[keyof typeof SILENCE_DURATION];

export type FiringPeriod = { alertId: number; severity: string; title: string; from: string; to: string | null };

export type TimelineRow = { service: string; periods: FiringPeriod[] };

export type AlertTimeline = { from: string; to: string; rows: TimelineRow[] };

export const SERIES_KIND = { value: "value", state: "state" } as const;

export type SeriesKind = (typeof SERIES_KIND)[keyof typeof SERIES_KIND];

export type AlertStateSegment = { from: string; to: string; state: AlertState | "ok" };

export type AlertSeries = {
  kind: SeriesKind;
  from: string;
  to: string;
  threshold: number | null;
  unit: string | null;
  points: { ts: string; value: number }[];
  segments: AlertStateSegment[];
};

export type AlertRuleRow = {
  key: string;
  title: string;
  expr: string;
  severity: string;
  threshold: number | null;
  unit: string | null;
  forMs: number;
  services: string[];
  lastFiredAt: string | null;
  firing: number;
};

/** The alerts screen's top-level tab: the alerts themselves, or the read-only rules. */
export const ALERT_TAB = { alerts: "alerts", rules: "rules" } as const;

export type AlertTab = (typeof ALERT_TAB)[keyof typeof ALERT_TAB];
