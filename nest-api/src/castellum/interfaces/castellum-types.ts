/** A service's last health probe. */
export type LastProbe = { at: Date; ok: boolean };

/** What Iknos last heard from a service. */
export type LastNews = {
  /** `null` when it was not probed in the last day. */
  probe: LastProbe | null;
  /** The last scrape that worked, `null` when none did in the last day. A failed one leaves no row. */
  scrapedAt: Date | null;
};

/** One site's nginx access lines over the window. */
export type AccessCounts = { requests: number; errors5xx: number; p95Ms: number | null };

/** One file a collector has read, and when it last stored something from it. */
export type ReadFile = { host: string; filePath: string; updatedAt: Date };

/** Where a site's access lines come from. */
export type LogSource = { host: string; logGlob: string | null };

/** A registry row, as far as this read needs it. */
export type RegistryRow = LogSource & { name: string; hosts: string | null; enabled: boolean };

/** The intervals of a series read from the access lines: where they start, how wide, how many. */
export type SeriesGrid = { from: Date; bucketMs: number; buckets: number };

/** What the access lines and the health probes say of a site, by interval. */
export type AccessSeries = {
  counts: ReadonlyMap<number, AccessCounts>;
  /** The intervals during which the site's collector was at work: it probed the site. */
  watched: ReadonlySet<number>;
};
