"use client";

import { SeriesToggle } from "@components/charts/kit/SeriesToggle";
import { FilterSelect } from "@components/traces/runs/FilterSelect";
import { useRouteMethodFilter, useRouteServiceFilter, useRouteSort } from "@lib/fleetRouteState";
import { ROUTE_SORT } from "@lib/interfaces/fleetRoutesTypes";
import { METRICS_TEXT } from "@text/metrics";

import type { FleetFiltersProps } from "@components/metrics/interfaces/metricsScreenTypes";
import type { RouteSort } from "@lib/interfaces/fleetRoutesTypes";

const SORT_OPTIONS = Object.values(ROUTE_SORT).map((value) => ({ value, label: METRICS_TEXT.sortOptions[value] }));

/** Service and Method selects, and the p95 / p99 / Errors / Volume toggle that orders the table. */
export const FleetFilters = ({ list }: FleetFiltersProps) => {
  const [service, setService] = useRouteServiceFilter();
  const [method, setMethod] = useRouteMethodFilter();
  const [sort, setSort] = useRouteSort();
  const methods = [...new Set((list?.routes ?? []).map((row) => row.method))].sort();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect
        label={METRICS_TEXT.filterService}
        value={service}
        options={(list?.services ?? []).map((name) => ({ value: name, label: name }))}
        onChange={(next) => void setService(next)}
        testId="routes-filter-service"
      />
      <FilterSelect
        label={METRICS_TEXT.filterMethod}
        value={method}
        options={methods.map((name) => ({ value: name, label: name }))}
        onChange={(next) => void setMethod(next)}
        testId="routes-filter-method"
      />
      <div className="ml-auto">
        <SeriesToggle
          value={sort}
          options={SORT_OPTIONS}
          onChange={(next) => void setSort(next as RouteSort)}
          label={METRICS_TEXT.sortLabel}
        />
      </div>
    </div>
  );
};
