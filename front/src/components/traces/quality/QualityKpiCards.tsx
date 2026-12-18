import { KpiCard } from "@components/kpi/KpiCard";
import { deltaPts, formatPct, signed } from "@lib/aiRunFormat";
import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { TRACES_TEXT } from "@text/traces";

import type { QualityKpiCardsProps } from "@components/traces/quality/interfaces/qualityScreenTypes";
import type { Rate } from "@lib/interfaces/aiRunTypes";

/** "+2.4 pts" against the window before, or why there is no comparison. */
const ptsLine = (now: Rate, before: Rate | null) => {
  const pts = deltaPts(now, before);
  return pts === null ? TRACES_TEXT.noBaseline : TRACES_TEXT.ptsDelta(signed(pts, 1));
};

/**
 * Checks passed (vs the previous window), gates failed (in N runs), human approval, runs with
 * checks (IKN-136, `11-ai-quality.png`). Approval with no review says so instead of a 0 %.
 */
export const QualityKpiCards = ({ kpis, failures }: QualityKpiCardsProps) => {
  const gatesFailed = failures.reduce((sum, pattern) => sum + pattern.failures, 0);
  const failedRuns = kpis.checksPassed.total - kpis.checksPassed.hits;
  const reviewed = kpis.approved.total > 0;

  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      data-testid="quality-kpis"
    >
      <KpiCard
        label={TRACES_TEXT.qkChecks}
        value={formatPct(kpis.checksPassed)}
        detail={ptsLine(kpis.checksPassed, kpis.previous?.checksPassed ?? null)}
      />
      <KpiCard
        label={TRACES_TEXT.qkGatesFailed}
        value={formatCount(gatesFailed)}
        detail={TRACES_TEXT.qkGatesFailedHint(failedRuns)}
      />
      <KpiCard
        label={TRACES_TEXT.qkApproved}
        value={reviewed ? formatPct(kpis.approved) : MISSING}
        detail={reviewed ? ptsLine(kpis.approved, kpis.previous?.approved ?? null) : TRACES_TEXT.qkNoReview}
      />
      <KpiCard
        label={TRACES_TEXT.qkWithChecks}
        value={formatCount(kpis.checksPassed.total)}
        detail={TRACES_TEXT.qkWithChecksHint(kpis.runs)}
      />
    </div>
  );
};
