import { parseWindow } from "@logs/log-query";
import { BadRequestException } from "@nestjs/common";

import type { OperationBucket } from "@contracts/itinera";
import type {
  BucketCounts,
  OperationQuery,
  OperationQueryInput,
  SeenQuery,
  SeenQueryInput,
  SiteRow,
} from "./interfaces/itinera-types";

/** A panel reads one hour. A day is room to spare, and the bound keeps one call from scanning the retention. */
export const MAX_OPERATION_SPAN_MS = 24 * 60 * 60 * 1000;

/** The panel draws about thirty points: an hour is thirty 2-minute bars. */
const TARGET_BUCKETS = 30;

const MINUTE_MS = 60_000;

/**
 * nginx writes `$time_local`, to the second, when the request ends. A line can therefore carry a
 * second earlier than the instant Itinera noted, never more.
 */
export const SEEN_LEAD_MS = 2_000;

/** How long after the request a line is still taken as its own. Past that, Itinera stops asking. */
export const SEEN_WINDOW_MS = 60_000;

/** `log_entry.route` is `VARCHAR(255)`. */
const MAX_ROUTE_LENGTH = 255;

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** A template: a path whose parameters are `:name` segments, and nothing that reads as SQL or regex. */
const TEMPLATE = /^\/[A-Za-z0-9._~\-/:$]*$/;

/** A path as asked: anything but whitespace, a query or a fragment. */
const PATH = /^\/[^\s?#]*$/;

/** Whole minutes, at least one, so the panel's axis reads without arithmetic. */
export function bucketMsFor(spanMs: number): number {
  return Math.max(1, Math.ceil(spanMs / TARGET_BUCKETS / MINUTE_MS)) * MINUTE_MS;
}

function requireService(service: string | undefined): string {
  if (!service) throw new BadRequestException("'service' is required");
  return service;
}

function requireMethod(method: string | undefined): string {
  const upper = method?.toUpperCase() ?? "";
  if (!METHODS.has(upper)) throw new BadRequestException("'method' must be an HTTP method such as GET");
  return upper;
}

function requireRoute(route = ""): string {
  if (route.length > MAX_ROUTE_LENGTH || !TEMPLATE.test(route)) {
    throw new BadRequestException("'route' must be a path such as /api/logs/:id");
  }
  return route;
}

/** What names an operation, checked: the same three parameters on both operation routes. */
export const requireOperation = (input: OperationQueryInput) => ({
  service: requireService(input.service),
  method: requireMethod(input.method),
  route: requireRoute(input.route),
});

export function toOperationQuery(input: OperationQueryInput): OperationQuery {
  const operation = requireOperation(input);

  const { from, to } = parseWindow(input);
  const span = to.getTime() - from.getTime();
  if (span > MAX_OPERATION_SPAN_MS) throw new BadRequestException("the window must be at most 24 hours");

  return { ...operation, from, to, bucketMs: bucketMsFor(span) };
}

export function toSeenQuery(input: SeenQueryInput): SeenQuery {
  const service = requireService(input.service);
  const method = requireMethod(input.method);

  const path = input.path ?? "";
  if (path.length > MAX_ROUTE_LENGTH || !PATH.test(path)) {
    throw new BadRequestException("'path' must be the path that was asked for, without its query");
  }

  const status = Number(input.status);
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    throw new BadRequestException("'status' must be an HTTP status code");
  }

  const after = new Date(input.after ?? "");
  if (Number.isNaN(after.getTime())) throw new BadRequestException("'after' must be an ISO-8601 timestamp");

  return { service, method, path, status, after };
}

/**
 * Every interval of the window, quiet ones as zeroes: the x-axis stays the hour that was asked for,
 * and a quiet stretch reads as quiet rather than missing.
 */
export function fillBuckets(
  query: OperationQuery,
  counts: BucketCounts[],
  p95s: Map<number, number>,
): OperationBucket[] {
  const byIndex = new Map(counts.map((row) => [row.bucket, row]));
  const total = Math.ceil((query.to.getTime() - query.from.getTime()) / query.bucketMs);

  return Array.from({ length: total }, (_, index) => {
    const row = byIndex.get(index);
    return {
      at: new Date(query.from.getTime() + index * query.bucketMs).toISOString(),
      requests: row?.requests ?? 0,
      errors5xx: row?.errors5xx ?? 0,
      p95Ms: p95s.get(index) ?? null,
    };
  });
}

/** Percent, one decimal place kept by the caller; `null` with nothing to divide by. */
export const errorRateOf = (errors: number, requests: number): number | null =>
  requests === 0 ? null : (errors / requests) * 100;

/** The console's log view on one line: its second, its path, its status. */
export function logHref(service: string, line: { ts: Date; route: string | null; status: number }): string {
  const params = new URLSearchParams({ service });
  if (line.route) params.set("route", line.route);
  params.set("status", String(line.status));
  params.set("range", "1h");
  // `$time_local` is to the second: the line sits somewhere in its second, so the window is that second.
  const second = Math.floor(line.ts.getTime() / 1000) * 1000;
  params.set("from", new Date(second).toISOString());
  params.set("to", new Date(second + 1000).toISOString());
  return `/logs?${params}`;
}

export const traceHref = (traceId: string | null): string | null =>
  traceId ? `/logs?${new URLSearchParams({ range: "24h", trace: traceId })}` : null;

/** The console's log view on the route over the last hour. The route filter understands `:name`. */
export const openHref = (service: string, route: string): string =>
  `/logs?${new URLSearchParams({ service, route, range: "1h" })}`;

/** A domain as nginx's `$host` has it: lower case, no port, no trailing dot. */
const normaliseHost = (host: string) => host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");

/**
 * The site that serves a domain: the row whose `hosts` lists it (the shared access log's rule), else
 * the row whose own log is `<first label>.access.log` (`/var/log/nginx/iknos.access.log` for
 * `iknos.1991computer.com`). `null` when no row claims it.
 */
export function siteForHost(rows: SiteRow[], host: string): string | null {
  const domain = normaliseHost(host);
  const listed = rows.find((row) => (row.hosts ?? "").toLowerCase().split(/\s+/).includes(domain));
  if (listed) return listed.name;
  const label = domain.split(".")[0] ?? "";
  const own = rows.find((row) => row.logGlob !== null && row.logGlob.split("/").at(-1) === `${label}.access.log`);
  return own?.name ?? null;
}
