"use client";

import { SeriesToggle } from "@components/charts/kit/SeriesToggle";
import { PolledState } from "@components/states/PolledState";
import { ScreenNotice } from "@components/states/ScreenNotice";
import { FilterSelect } from "@components/traces/runs/FilterSelect";
import { useVersionView } from "@lib/aiRunsState";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { VERSION_METRIC } from "@lib/interfaces/versionHeatmapTypes";
import { useVersions } from "@lib/useAiRuns";
import { heatKey } from "@lib/versionHeatmap";
import { TRACES_TEXT } from "@text/traces";
import { SelectedCellCard } from "./SelectedCellCard";
import { VersionGrid } from "./VersionGrid";
import { VersionHeatmap } from "./VersionHeatmap";
import { VersionHistory } from "./VersionHistory";

import type { VersionMetric } from "@lib/interfaces/versionHeatmapTypes";

const METRIC_OPTIONS = Object.values(VERSION_METRIC).map((value) => ({ value, label: TRACES_TEXT.heatMetrics[value] }));

/**
 * AI versions (IKN-136, `12-ai-versions.png`): the prompt × model heatmap coloured by the chosen
 * metric, the selected pair's runs, the version history, then the measure-by-measure comparison
 * against a reference version (IKN-94) for whoever wants the significance tests.
 */
export const VersionsView = () => {
  const [service] = useSelectedService();
  const [range] = useTimeRange();
  const [view, setView] = useVersionView();
  const versions = useVersions({ service, step: view.step, range });

  if (service === null) return <ScreenNotice>{TRACES_TEXT.pickService}</ScreenNotice>;
  const report = versions.data;
  const steps = report?.steps ?? [];
  const stepLabel = steps.find((step) => step.id === view.step)?.label ?? TRACES_TEXT.wholePipeline;
  const columns = report?.columns ?? [];
  const selected = columns.find((column) => heatKey(column.version, column.model) === view.cell) ?? null;

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="versions-view"
    >
      <header className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="font-display text-2xl font-semibold text-slate-50">{TRACES_TEXT.versionsTitle(service)}</h1>
          <p className="text-xs text-slate-400">{TRACES_TEXT.versionsScope(stepLabel, range)}</p>
        </div>
        <FilterSelect
          label={TRACES_TEXT.stepLabel}
          value={view.step}
          options={steps.map((step) => ({ value: step.id, label: step.label }))}
          onChange={(step) => void setView({ step, ref: null, cell: null })}
          testId="version-step"
        />
        <SeriesToggle
          value={view.metric}
          options={METRIC_OPTIONS}
          onChange={(metric) => void setView({ metric: metric as VersionMetric })}
          label={TRACES_TEXT.heatmapLabel}
        />
      </header>

      {report === null ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={versions} />
        </section>
      ) : columns.length === 0 ? (
        <p className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
          {TRACES_TEXT.noVersions}
        </p>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-3">
            <section className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4 xl:col-span-2">
              <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.heatmapTitle}</h2>
              <VersionHeatmap
                columns={columns}
                metric={view.metric}
                selected={view.cell}
                onSelect={(cell) => void setView({ cell })}
              />
            </section>
            <div className="flex flex-col gap-4">
              <section className="rounded-xl border border-ink-800 bg-ink-900 p-4">
                <SelectedCellCard column={selected} />
              </section>
              <section className="flex flex-col gap-2 rounded-xl border border-ink-800 bg-ink-900 p-4">
                <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.historyTitle}</h2>
                <VersionHistory columns={columns} />
              </section>
            </div>
          </div>

          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.compareTitle}</h2>
            <VersionGrid
              columns={columns}
              reference={view.ref}
              onReference={(ref) => void setView({ ref })}
            />
          </section>
        </>
      )}
    </div>
  );
};
