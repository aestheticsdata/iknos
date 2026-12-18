import { KpiCard } from "@components/kpi/KpiCard";
import { formatDuration } from "@lib/duration";
import { formatCount } from "@lib/format";
import { formatShare } from "@lib/trafficFormat";
import { variation } from "@lib/variation";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { SiteKpisProps } from "@components/traffic/interfaces/trafficViewTypes";

/**
 * The site's five headline figures (IKN-130, `10-traffic-site.png`): visitors against the period
 * before, page views per visitor, the human share, the average visit and the bounce rate.
 */
export const SiteKpis = ({ traffic }: SiteKpisProps) => {
  const { totals, previous } = traffic;
  const perVisitor = totals.visitorDays > 0 ? (totals.pageViews / totals.visitorDays).toFixed(1) : "—";
  const humans = totals.requests > 0 ? totals.humanRequests / totals.requests : null;
  const bots = totals.botRequests + totals.scannerRequests;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <KpiCard
        label={TRAFFIC_TEXT.kpiVisitors}
        value={formatCount(totals.visitorDays)}
        variation={variation(totals.visitorDays, previous.visitorDays)}
        variationLabel={TRAFFIC_TEXT.vsPrevious}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiPageViews}
        value={formatCount(totals.pageViews)}
        detail={TRAFFIC_TEXT.perVisitor(perVisitor)}
        variation={variation(totals.pageViews, previous.pageViews)}
        variationLabel={TRAFFIC_TEXT.vsPrevious}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiHumans}
        value={formatShare(humans)}
        detail={TRAFFIC_TEXT.peopleBots(formatCount(totals.humanRequests), formatCount(bots))}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiAvgVisit}
        value={traffic.avgVisitMs === null ? "—" : formatDuration(traffic.avgVisitMs)}
        detail={TRAFFIC_TEXT.humansOnlyDetail}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiBounce}
        value={formatShare(traffic.bounceRate)}
        detail={TRAFFIC_TEXT.singleVisitsDetail}
      />
    </div>
  );
};
