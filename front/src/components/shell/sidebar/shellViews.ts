import { ROUTES } from "@lib/routes";
import { CHASSIS_TEXT } from "@text/chassis";
import {
  AlignLeft,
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
export const VIEW_BADGE = { none: "none", issues: "issues", alerts: "alerts" } as const;

/**
 * The sidebar's views (IKN-128), in the handoff's order. Hosts (`Server`) joins between Traffic and
 * AI runs with its screen, IKN-141: a link to a page that does not exist yet would be a dead row.
 */
export const SHELL_VIEWS = [
  { key: "logs", label: CHASSIS_TEXT.viewLogs, href: ROUTES.logs, Icon: AlignLeft, badge: VIEW_BADGE.none },
  { key: "metrics", label: CHASSIS_TEXT.viewMetrics, href: ROUTES.metrics, Icon: ChartColumn, badge: VIEW_BADGE.none },
  { key: "traffic", label: CHASSIS_TEXT.viewTraffic, href: ROUTES.traffic, Icon: Waypoints, badge: VIEW_BADGE.none },
  { key: "traces", label: CHASSIS_TEXT.viewTraces, href: ROUTES.traces, Icon: Hourglass, badge: VIEW_BADGE.none },
  { key: "quality", label: CHASSIS_TEXT.viewQuality, href: ROUTES.tracesQuality, Icon: Star, badge: VIEW_BADGE.none },
  {
    key: "versions",
    label: CHASSIS_TEXT.viewVersions,
    href: ROUTES.tracesVersions,
    Icon: GitBranch,
    badge: VIEW_BADGE.none,
  },
  { key: "sets", label: CHASSIS_TEXT.viewSets, href: ROUTES.tracesSets, Icon: FlaskConical, badge: VIEW_BADGE.none },
  { key: "issues", label: CHASSIS_TEXT.viewIssues, href: ROUTES.issues, Icon: TriangleAlert, badge: VIEW_BADGE.issues },
  { key: "alerts", label: CHASSIS_TEXT.viewAlerts, href: ROUTES.alerts, Icon: Bell, badge: VIEW_BADGE.alerts },
  { key: "hosts", label: CHASSIS_TEXT.viewHosts, href: ROUTES.hosts, Icon: Server, badge: VIEW_BADGE.none },
] as const;

/** The view an address belongs to: the longest href it starts with (`/traces/quality` is not `/traces`). */
export const activeViewHref = (pathname: string) =>
  SHELL_VIEWS.map((view) => view.href as string)
    .filter((href) => pathname.startsWith(href))
    .sort((a, b) => b.length - a.length)[0];
