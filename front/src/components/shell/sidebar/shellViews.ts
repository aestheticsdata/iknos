import { ROUTES } from "@lib/routes";
import { CHASSIS_TEXT } from "@text/chassis";
import {
  AlignLeft,
  ArrowDownToLine,
  Bell,
  ChartColumn,
  FlaskConical,
  GitBranch,
  Hourglass,
  Server,
  Star,
  TriangleAlert,
  Waypoints,
} from "lucide-react";

/** What sits at the right of a view row: nothing, the open-issue count, or the firing-alert count. */
export const VIEW_BADGE = { none: "none", issues: "issues", alerts: "alerts", lag: "lag" } as const;

type ViewBadge = (typeof VIEW_BADGE)[keyof typeof VIEW_BADGE];

/** One sidebar view: its key, label, page, icon and the count at its right. */
const view = (key: string, href: string, Icon: typeof Bell) => ({
  key,
  label: LABEL[key],
  href,
  Icon,
  badge: VIEW_BADGE.none as ViewBadge,
});

const LABEL: Record<string, string> = {
  logs: CHASSIS_TEXT.viewLogs,
  metrics: CHASSIS_TEXT.viewMetrics,
  traffic: CHASSIS_TEXT.viewTraffic,
  hosts: CHASSIS_TEXT.viewHosts,
  ingest: CHASSIS_TEXT.viewIngest,
  traces: CHASSIS_TEXT.viewTraces,
  quality: CHASSIS_TEXT.viewQuality,
  versions: CHASSIS_TEXT.viewVersions,
  sets: CHASSIS_TEXT.viewSets,
  issues: CHASSIS_TEXT.viewIssues,
  alerts: CHASSIS_TEXT.viewAlerts,
};

/**
 * The compact sidebar's views (IKN-143), in the handoff's order: the infrastructure views, then the
 * AI group (Runs, Quality, Versions, Test sets, folded under one row), then Issues and Alerts.
 */
export const MAIN_VIEWS = [
  view("logs", ROUTES.logs, AlignLeft),
  view("metrics", ROUTES.metrics, ChartColumn),
  view("traffic", ROUTES.traffic, Waypoints),
  view("hosts", ROUTES.hosts, Server),
  { ...view("ingest", ROUTES.ingest, ArrowDownToLine), badge: VIEW_BADGE.lag },
];

export const AI_VIEWS = [
  view("traces", ROUTES.traces, Hourglass),
  view("quality", ROUTES.tracesQuality, Star),
  view("versions", ROUTES.tracesVersions, GitBranch),
  view("sets", ROUTES.tracesSets, FlaskConical),
];

export const TAIL_VIEWS = [
  { ...view("issues", ROUTES.issues, TriangleAlert), badge: VIEW_BADGE.issues },
  { ...view("alerts", ROUTES.alerts, Bell), badge: VIEW_BADGE.alerts },
];

/** Every view, for the command palette and the breadcrumb. */
export const SHELL_VIEWS = [...MAIN_VIEWS, ...AI_VIEWS, ...TAIL_VIEWS];

/** The view an address belongs to: the longest href it starts with (`/traces/quality` is not `/traces`). */
export const activeViewHref = (pathname: string) =>
  SHELL_VIEWS.map((view) => view.href as string)
    .filter((href) => pathname.startsWith(href))
    .sort((a, b) => b.length - a.length)[0];
