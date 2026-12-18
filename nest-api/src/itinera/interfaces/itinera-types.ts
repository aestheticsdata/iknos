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
