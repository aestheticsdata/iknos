/** The query strings as they arrive. Strings, because the global pipe runs without `transform`. */
export type OperationQueryInput = {
  service?: string;
  host?: string;
  method?: string;
  route?: string;
  from?: string;
  to?: string;
};

export type SeenQueryInput = {
  service?: string;
  host?: string;
  method?: string;
  path?: string;
  status?: string;
  after?: string;
};

/** One operation over one window, once its query string has been checked. */
export type OperationQuery = {
  service: string;
  method: string;
  route: string;
  from: Date;
  to: Date;
  bucketMs: number;
};

export type TrafficQueryInput = OperationQueryInput & { bucketMs?: string; timeZone?: string };

/** One operation's traffic over one window, once its query string has been checked (IKN-160). */
export type TrafficQuery = OperationQuery & { timeZone: string };

/** Lines that share an interval, a quarter of an hour, a status and a latency bin. */
export type TrafficCell = {
  bucket: number;
  /** Quarters of an hour since `quarterStart(from)`. */
  quarter: number;
  status: number;
  /** `null` for lines without a duration. */
  bin: number | null;
  calls: number;
};

/** Calls in one latency bin, `null` for lines without a duration. */
export type BinnedCalls = { bin: number | null; calls: number };

/** The part of a window that has data. */
export type Coverage = { from: Date; to: Date };

/** Calls per quarter of an hour, counted from `origin`, and the time they cover. */
export type QuarterCalls = { origin: Date; calls: Map<number, number>; coverage: Coverage | null };

/** One request Itinera made, to find the line it left. */
export type SeenQuery = {
  service: string;
  method: string;
  path: string;
  status: number;
  after: Date;
};

/** A line as the two queries read it. */
export type AccessLineRow = {
  id: bigint | number | string;
  ts: Date;
  status: number;
  route: string | null;
  durationMs: number | null;
  message: string;
  traceId: string | null;
  clientIp: string | null;
};

/** What the bucket query returns per interval that had lines. */
export type BucketCounts = { bucket: number; requests: number; errors5xx: number };

/** A registry row as the host lookup reads it. */
export type SiteRow = { name: string; logGlob: string | null; hosts: string | null };

/** How a request names its site: by registry name, or by the domain it is served under. */
export type SiteNaming = Pick<OperationQueryInput, "service" | "host">;

export type FleetQueryInput = { apps?: string; timeZone?: string };

/** An app as Itinera names it: its domain and the path its API lives under. `""` is the whole site. */
export type AppAddress = { host: string; path: string };

/** An app Iknos knows, with the site that serves it. */
export type FleetSite = AppAddress & { service: string };

/** An app once its host was looked up: `null` when no site serves it. */
export type LocatedApp = AppAddress & { service: string | null };

export type FleetWindow = Coverage & { timeZone: string };

/** One app's lines that share 15 minutes of the window, a quarter of the clock and a duration. */
export type FleetCell = {
  /** Fifteen minutes counted from `from`, 0 to 95. */
  slot: number;
  /** Quarters of the clock since `quarterStart(from)`, for the hours of the day. */
  quarter: number;
  durationMs: number | null;
  /** The latency bin of `durationMs`, `null` with it. */
  bin: number | null;
  calls: number;
};
