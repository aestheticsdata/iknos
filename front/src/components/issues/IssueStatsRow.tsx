"use client";

import { KpiCard } from "@components/kpi/KpiCard";
import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { useIssueStats } from "@lib/useIssueStats";
import { ISSUES_TEXT } from "@text/issues";

/**
 * New in 24 h, events over 7 d, and the most widespread error — the same type and normalised
 * message across services, valued by how many services share it (IKN-133, ANSWERS §15).
 */
export const IssueStatsRow = () => {
  const stats = useIssueStats().data;
  const widest = stats?.widespread ?? null;

  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      data-testid="issue-stats"
    >
      <KpiCard
        label={ISSUES_TEXT.statNew}
        value={stats ? formatCount(stats.newLast24h) : MISSING}
      />
      <KpiCard
        label={ISSUES_TEXT.statEvents}
        value={stats ? formatCount(stats.events7d) : MISSING}
      />
      <KpiCard
        label={ISSUES_TEXT.statWidespread}
        value={widest ? ISSUES_TEXT.statWidespreadServices(widest.services.length) : MISSING}
        detail={
          widest ? `${widest.type ?? widest.message} · ${widest.services.join(", ")}` : ISSUES_TEXT.statWidespreadNone
        }
      />
    </div>
  );
};
