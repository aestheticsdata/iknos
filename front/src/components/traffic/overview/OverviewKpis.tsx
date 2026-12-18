import { KpiCard } from "@components/kpi/KpiCard";
import { formatCount } from "@lib/format";
import { formatShare } from "@lib/trafficFormat";
import { variation } from "@lib/variation";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { OverviewKpisProps } from "@components/traffic/interfaces/trafficViewTypes";

const share = (humans: number, requests: number) => (requests > 0 ? humans / requests : null);

/** Visitors, page views and the human share, every site summed, against the period before (IKN-130). */
export const OverviewKpis = ({ totals, previous }: OverviewKpisProps) => {
  const humans = share(totals.humanRequests, totals.requests);
  const humansBefore = share(previous.humanRequests, previous.requests);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <KpiCard
        label={TRAFFIC_TEXT.kpiVisitors}
        value={formatCount(totals.visitorDays)}
        variation={variation(totals.visitorDays, previous.visitorDays)}
        variationLabel={TRAFFIC_TEXT.vsPrevious}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiPageViews}
        value={formatCount(totals.pageViews)}
        variation={variation(totals.pageViews, previous.pageViews)}
        variationLabel={TRAFFIC_TEXT.vsPrevious}
      />
      <KpiCard
        label={TRAFFIC_TEXT.kpiHumans}
        value={formatShare(humans)}
        variation={humans !== null && humansBefore !== null ? variation(humans, humansBefore) : undefined}
        variationLabel={TRAFFIC_TEXT.vsPrevious}
      />
    </div>
  );
};
