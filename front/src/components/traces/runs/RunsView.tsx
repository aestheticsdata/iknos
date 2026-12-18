"use client";

import { PolledState } from "@components/states/PolledState";
import { useRunFilters } from "@lib/aiRunsState";
import { useSelectedService, useTimeRange } from "@lib/chassisState";
import { useRunList } from "@lib/useAiRuns";
import { RunCharts } from "./RunCharts";
import { RunFilters } from "./RunFilters";
import { RunKpis } from "./RunKpis";
import { RunTable } from "./RunTable";

/**
 * The run list (IKN-91) — every AI pipeline run of the rail's service, or of every service on `all`,
 * in the top bar's range: the filters and the window's headline numbers above, the runs below.
 *
 * A run opens on its own page (IKN-92), so the list keeps the whole height.
 */
export const RunsView = () => {
  const [service] = useSelectedService();
  const [range] = useTimeRange();
  const [state, setState] = useRunFilters();
  const filters = { checks: state.checks, review: state.review, prompt: state.prompt, model: state.model };
  const list = useRunList({ service, range, filters, page: state.page });

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="runs-view"
    >
      <RunFilters
        list={list.data}
        range={range}
        filters={filters}
        onChange={(next) => void setState({ ...next, page: 0 })}
      />
      {list.data !== null && (
        <>
          <RunKpis
            kpis={list.data.kpis}
            runsPerDay={list.data.charts.runsPerDay}
          />
          <RunCharts charts={list.data.charts} />
        </>
      )}

      {list.data !== null ? (
        <RunTable
          list={list.data}
          page={state.page}
          filtered={Object.values(filters).some((value) => value !== null)}
          onPage={(page) => void setState({ page })}
        />
      ) : (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={list} />
        </section>
      )}
    </div>
  );
};
