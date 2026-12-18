/**
 * Every path in one place — `trailingSlash: true` means these are compared with the slash stripped.
 *
 * `logs` is the work area: the log explorer when the rail is on `all`, one service's dashboard with
 * the same panel underneath when it is not. `issues` joined it with IKN-14, `alerts` with IKN-15
 * and `metrics` with IKN-23 — each with the ticket that gave it data, never before (§4).
 */
export const ROUTES = {
  login: "/login",
  register: "/register",
  recover: "/recover",
  about: "/about",
  logs: "/logs",
  /** Grouped errors (IKN-14). Not a log-query view — see `LOG_QUERY_VIEWS` below. */
  issues: "/issues",
  /** Which route costs the selected service its p95 (IKN-23). */
  metrics: "/metrics",
  /** Visitors per site, read from the nginx access logs (IKN-83). */
  traffic: "/traffic",
  /** The AI pipeline runs received over OTLP (IKN-87), listed with their checks and reviews (IKN-91). */
  traces: "/traces",
  /** One service's AI quality over the range, against the range before (IKN-93). */
  tracesQuality: "/traces/quality",
  /** One service's step compared across prompt versions and models (IKN-94). */
  tracesVersions: "/traces/versions",
  /** Named sets of AI runs kept as regression cases (IKN-95). */
  tracesSets: "/traces/sets",
  /** Two runs side by side: two attempts of one trace, or two traces (IKN-139). */
  tracesCompare: "/traces/compare",
  /** Each host's CPU, memory, load and disk, and Iknos's own storage (IKN-141). */
  hosts: "/hosts",
  /** The Kafka pipeline (IKN-144). */
  ingest: "/ingest",
  /** What the collector's rule engine is saying about the fleet (IKN-15). */
  alerts: "/alerts",
  /**
   * The view that was folded into `logs`. Still routed, and only so that the links shipped with it
   * keep working: the page at this path forwards to `logs` with the query string intact.
   */
  service: "/service",
  /** The internal primitive gallery. Reachable, deliberately not in the rail. */
  design: "/design",
} as const;

/**
 * The views that read the log query out of the URL.
 *
 * One entry today, and still a list rather than a comparison: a ⌘K hit that sets a filter or opens
 * a trace has to know whether the page it is on will *answer* it, and the day the metrics view
 * (IKN-23) reads the same query, adding it here is the whole change. Anywhere else — the design
 * gallery, an auth screen — a filter would be written onto a page that never reads it, which is
 * why the palette navigates first.
 */
export const LOG_QUERY_VIEWS: readonly string[] = [ROUTES.logs];

/** Where `/` sends a signed-in visitor: the work area, which answers with or without a selection. */
export const HOME = ROUTES.logs;

/** One run's page (IKN-92): `/traces/<trace id>`. */
export const runPath = (traceId: string): string => `${ROUTES.traces}/${traceId}`;

/**
 * The service page for `name`, carrying the current query (range, host…) but not the previous
 * page's tab (IKN-142): a sidebar click opens the service's own page.
 */
export const servicePagePath = (current: URLSearchParams, name: string): string => {
  const params = new URLSearchParams(current);
  params.set("service", name);
  params.delete("tab");
  return `${ROUTES.service}?${params.toString()}`;
};
