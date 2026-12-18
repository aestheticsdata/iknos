"use client";

import { shortModel } from "@lib/aiRunFormat";
import { formatCount } from "@lib/format";
import { VERSION_METRIC } from "@lib/interfaces/versionHeatmapTypes";
import { formatMicros } from "@lib/spanTimeline";
import { cn } from "@lib/utils";
import { buildHeatmap, heatKey } from "@lib/versionHeatmap";
import { TRACES_TEXT } from "@text/traces";

import type { VersionHeatmapProps } from "@components/traces/versions/interfaces/versionsScreenTypes";
import type { VersionMetric } from "@lib/interfaces/versionHeatmapTypes";

const FORMAT: Record<VersionMetric, (value: number) => string> = {
  [VERSION_METRIC.passRate]: (value) => `${Math.round(value)} %`,
  [VERSION_METRIC.p95]: (value) => formatMicros(value),
  [VERSION_METRIC.tokens]: (value) => formatCount(Math.round(value)),
  [VERSION_METRIC.runs]: (value) => formatCount(value),
};

/** The faintest a measured cell gets, so a 0 % still reads as a cell and not as a hole. */
const FLOOR = 0.08;

/**
 * Prompt × model as a single-hue cyan heatmap (IKN-136, `12-ai-versions.png`): opacity follows
 * the metric, "no checks" is neutral, a pair never run is dashed. A cell selects its runs.
 */
export const VersionHeatmap = ({ columns, metric, selected, onSelect }: VersionHeatmapProps) => {
  const map = buildHeatmap(columns, metric);

  return (
    <div className="flex flex-col gap-3">
      <div className="ik-scroll-x overflow-x-auto">
        <table className="border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th />
              {map.models.map((model) => (
                <th
                  key={model}
                  scope="col"
                  className="px-2 pb-1 text-left font-mono font-normal text-slate-400"
                >
                  {shortModel(model)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {map.prompts.map((prompt) => (
              <tr key={prompt}>
                <th
                  scope="row"
                  className="pr-3 text-left font-mono font-normal text-slate-300"
                >
                  {prompt}
                </th>
                {map.models.map((model) => {
                  const key = heatKey(prompt, model);
                  const cell = map.cells.get(key);
                  if (cell === undefined) {
                    return (
                      <td
                        key={model}
                        className="h-12 min-w-24 rounded-md border border-dashed border-ink-800 px-2 text-center text-micro text-slate-600"
                      >
                        {TRACES_TEXT.heatNotRun}
                      </td>
                    );
                  }
                  return (
                    <td
                      key={model}
                      className="h-12 min-w-24 p-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(key)}
                        aria-pressed={selected === key}
                        className={cn(
                          "relative flex size-full items-center justify-center overflow-hidden rounded-md border font-mono tabular-nums transition-colors duration-150",
                          selected === key ? "border-cyan-300" : "border-transparent hover:border-ink-700",
                          cell.intensity === null && "bg-ink-850 text-slate-500",
                        )}
                        data-testid="version-cell"
                      >
                        {cell.intensity !== null && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 bg-cyan-500"
                            style={{ opacity: Math.max(FLOOR, cell.intensity) }}
                          />
                        )}
                        <span className="relative text-slate-50">
                          {cell.value === null ? TRACES_TEXT.heatNoChecks : FORMAT[metric](cell.value)}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 text-micro text-slate-500">
        <span>{metric === VERSION_METRIC.passRate ? TRACES_TEXT.heatLegendLow : "0"}</span>
        <span className="h-2 w-32 rounded-full bg-linear-to-r from-cyan-500/10 to-cyan-500" />
        <span>{metric === VERSION_METRIC.passRate ? TRACES_TEXT.heatLegendHigh : TRACES_TEXT.heatLegendMax}</span>
        <span className="ml-3 inline-block size-3 rounded-sm bg-ink-850" />
        <span>{TRACES_TEXT.heatNoChecks}</span>
        <span className="ml-3 inline-block size-3 rounded-sm border border-dashed border-ink-800" />
        <span>{TRACES_TEXT.heatNotRun}</span>
      </div>
    </div>
  );
};
