"use client";

import { EmptyState } from "@components/states/EmptyState";
import { EMPTY } from "@components/states/interfaces/stateTypes";
import { PolledState } from "@components/states/PolledState";
import { ScreenNotice } from "@components/states/ScreenNotice";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { useQuality } from "@lib/useAiRuns";
import { TRACES_TEXT } from "@text/traces";
import { FailureTable } from "./FailureTable";
import { MostFailedGates } from "./MostFailedGates";
import { QualityChart } from "./QualityChart";
import { QualityKpiCards } from "./QualityKpiCards";

/**
 * One service's AI quality (IKN-93): four KPIs against the window before, the daily rates with the
 * version changes marked, and the gates that fail most. The rail picks the service, the top bar the
 * window; the chart always spans the retention, so a change has days on both sides of it.
 */
export const QualityView = () => {
  const [service] = useSelectedService();
  const [range] = useTimeRange();
  const quality = useQuality(service, range);

  if (service === null) return <ScreenNotice>{TRACES_TEXT.pickService}</ScreenNotice>;
  const report = quality.data;

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="quality-view"
    >
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{TRACES_TEXT.qualityTitle(service)}</h1>
        {report !== null && (
          <p className="text-xs text-slate-400">
            {TRACES_TEXT.qualityScope(report.pipeline, report.steps, report.gates, range)}
          </p>
        )}
      </header>

      {report === null ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={quality} />
        </section>
      ) : report.kpis.runs === 0 && report.days.every((day) => day.runs === 0) ? (
        <p className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
          {TRACES_TEXT.noRunsQuality}
        </p>
      ) : (
        <>
          <QualityKpiCards
            kpis={report.kpis}
            failures={report.failures}
          />
          <QualityChart
            days={report.days}
            markers={report.markers}
          />
          {report.failures.length > 0 && <MostFailedGates failures={report.failures} />}
          {report.kpis.approved.total === 0 && (
            <EmptyState
              kind={EMPTY.setup}
              title={TRACES_TEXT.noReviewTitle}
              body={TRACES_TEXT.noReviewBody}
            />
          )}
          <FailureTable
            failures={report.failures}
            ticketing={report.ticketing}
            context={{ service, range, onCreated: quality.reload }}
          />
        </>
      )}
    </div>
  );
};
