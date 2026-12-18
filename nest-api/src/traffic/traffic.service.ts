import { PrismaService } from "@db/prisma.service";
import { Injectable } from "@nestjs/common";
import { aggregate, summarize } from "./aggregate";
import { bucketFor } from "./buckets";
import { combineOverview, periodTotals } from "./overview";
import { SITE_WHERE } from "./sites";

import type { PeriodTotals, SiteSummary, SiteTraffic, TrafficOverview } from "@contracts/traffic";
import type { WhoisService } from "@src/whois/whois.service";
import type { AccessRow, SitePeriods, TrafficDeps, TrafficQuery } from "./interfaces/traffic-types";

/**
 * Reads a site's access rows and hands them to the pure pass (IKN-83).
 *
 * Computed on every read, and nothing is stored: a site's range is tens of thousands of rows at
 * most, `(service, ts)` serves the read, and keeping no table of its own is what keeps the privacy
 * story simple — there is nothing to expire but the logs themselves (spec §3, D1).
 */

/**
 * The guard against a bot storm, not an expected path: past it the numbers are a floor and the
 * payload says so. Half a million rows of these few columns is a few hundred megabytes at worst.
 */
export const TRAFFIC_ROW_CAP = 500_000;

@Injectable()
export class TrafficService {
  private readonly prisma: PrismaService;
  private readonly whois: WhoisService;
  private readonly retentionDays: number;

  constructor(deps: TrafficDeps) {
    this.prisma = deps.prisma;
    this.whois = deps.whois;
    this.retentionDays = deps.retentionDays;
  }

  /** One site's dashboard. The caller has already checked that `service` is a registered site. */
  async site(service: string, query: TrafficQuery): Promise<Omit<SiteTraffic, "meta">> {
    const rows = await this.rows(service, query);
    const partial = rows.length > TRAFFIC_ROW_CAP;
    const window = { ...query, retentionDays: this.retentionDays };
    const kept = partial ? rows.slice(1) : rows;
    const geo = await this.whois.cachedCountries(kept.flatMap((row) => (row.clientIp ? [row.clientIp] : [])));

    return {
      service,
      partial,
      retentionDays: this.retentionDays,
      // `rows` is in time order with the extra row, if any, at the old end.
      ...aggregate(kept, window, geo),
      previous: await this.previous(service, query),
    };
  }

  /** One card per enabled site, busiest first, and the all-sites figures above them (IKN-130). */
  async overview(query: TrafficQuery): Promise<Omit<TrafficOverview, "meta">> {
    const sites = await this.prisma.service.findMany({
      where: { enabled: true, ...SITE_WHERE },
      orderBy: { name: "asc" },
      select: { name: true },
    });

    const window = { ...query, retentionDays: this.retentionDays };
    const periods: SitePeriods[] = [];
    const summaries: SiteSummary[] = [];
    // One site at a time rather than all at once: each pass holds its rows in memory, and the
    // overview is not worth holding every site's at the same moment.
    for (const { name } of sites) {
      const rows = await this.rows(name, query);
      const traffic = aggregate(rows.slice(-TRAFFIC_ROW_CAP), window);
      const previous = await this.previous(name, query);
      periods.push({ traffic, previous });
      summaries.push({ service: name, ...summarize(traffic), previousVisitorDays: previous.visitorDays });
    }

    summaries.sort((a, b) => b.visitorDays - a.visitorDays || b.requests - a.requests);
    return { sites: summaries, bucket: bucketFor(query.from, query.to), ...combineOverview(periods) };
  }

  /**
   * The same counts over the period of the same length just before this one — what "vs previous
   * period" compares with. Past the retention cut its rows are gone, and the counts say so by being 0.
   */
  private async previous(service: string, query: TrafficQuery): Promise<PeriodTotals> {
    const span = +query.to - +query.from;
    const before = { ...query, from: new Date(+query.from - span), to: query.from };
    const rows = await this.rows(service, before);
    return periodTotals(aggregate(rows.slice(-TRAFFIC_ROW_CAP), { ...before, retentionDays: this.retentionDays }));
  }

  /**
   * Only the columns the pass reads, and only the three `attrs` keys it needs — `attrs` also
   * carries the protocol, which nothing here uses. Ordered by `ts`: the first page view of a
   * visitor-day is the one that decides its entry page and source.
   */
  private async rows(service: string, { from, to }: TrafficQuery) {
    /* Newest first, then put back in order: past the cap it is the oldest rows that are left out,
       so a storm truncates the start of the range rather than blanking its most recent days. */
    const newestFirst = await this.prisma.$queryRaw<AccessRow[]>`
      SELECT ts,
             client_ip AS clientIp,
             http_method AS httpMethod,
             route,
             status_code AS statusCode,
             JSON_UNQUOTE(JSON_EXTRACT(attrs, '$.referrer')) AS referrer,
             JSON_UNQUOTE(JSON_EXTRACT(attrs, '$.userAgent')) AS userAgent,
             CAST(JSON_EXTRACT(attrs, '$.bytes') AS SIGNED) AS bytes,
             JSON_UNQUOTE(JSON_EXTRACT(attrs, '$.query')) AS query
        FROM log_entry
       WHERE service = ${service} AND logger = 'nginx.access' AND ts >= ${from} AND ts < ${to}
       ORDER BY ts DESC
       LIMIT ${TRAFFIC_ROW_CAP + 1}`;
    return newestFirst.reverse();
  }
}
