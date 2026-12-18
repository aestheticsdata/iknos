"use client";

import { Button } from "@components/ui/button";
import { shortModel } from "@lib/aiRunFormat";
import { useSelectedService } from "@lib/chassisState";
import { CHECKS, REVIEW } from "@lib/interfaces/aiRunTypes";
import { TRACES_TEXT } from "@text/traces";
import { FilterSelect } from "./FilterSelect";

import type { AiRunList, Checks, Review, RunFilterState } from "@lib/interfaces/aiRunTypes";
import type { RangeKey } from "@lib/timeRange";

const CHECK_OPTIONS = Object.values(CHECKS).map((value) => ({ value, label: TRACES_TEXT.checks[value] }));

const REVIEW_OPTIONS = Object.values(REVIEW).map((value) => ({ value, label: TRACES_TEXT.review[value] }));

/**
 * The run list's heading and filters (IKN-91). The service select *is* the rail's selection — the
 * same state, so the two can never disagree; the range is the top bar's. The prompt and model
 * selects offer what the window holds, read from every run rather than the filtered ones, so a
 * filter can always be undone from its own select.
 */
export const RunFilters = ({ list, range, filters, onChange }: RunFiltersProps) => {
  const [service, setService] = useSelectedService();
  const facets = list?.facets ?? { services: [], prompts: [], models: [] };
  const anyFilter = Object.values(filters).some((value) => value !== null);

  const services = facets.services.map((name) => ({ value: name, label: name }));
  // A selection the window no longer holds stays selectable, so the select never lies about it.
  if (service !== null && !facets.services.includes(service)) services.push({ value: service, label: service });

  const prompts = facets.prompts.map((p) => ({ value: p, label: p }));
  const models = facets.models.map((model) => ({ value: model, label: shortModel(model) }));

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{TRACES_TEXT.listTitle}</h1>
        {list !== null && (
          <span className="font-mono text-xs text-slate-500">
            {TRACES_TEXT.listScope(list.total, facets.services.length, range)}
          </span>
        )}
      </div>
      <form
        aria-label={TRACES_TEXT.filtersLabel}
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => event.preventDefault()}
      >
        <FilterSelect
          label={TRACES_TEXT.filterService}
          value={service}
          options={services}
          onChange={setService}
          testId="filter-service"
        />
        <FilterSelect
          label={TRACES_TEXT.filterChecks}
          value={filters.checks}
          options={CHECK_OPTIONS}
          onChange={(value) => onChange({ ...filters, checks: value as Checks | null })}
          testId="filter-checks"
        />
        <FilterSelect
          label={TRACES_TEXT.filterReview}
          value={filters.review}
          options={REVIEW_OPTIONS}
          onChange={(value) => onChange({ ...filters, review: value as Review | null })}
          testId="filter-review"
        />
        <FilterSelect
          label={TRACES_TEXT.filterPrompt}
          value={filters.prompt}
          options={prompts}
          onChange={(value) => onChange({ ...filters, prompt: value })}
          testId="filter-prompt"
        />
        <FilterSelect
          label={TRACES_TEXT.filterModel}
          value={filters.model}
          options={models}
          onChange={(value) => onChange({ ...filters, model: value })}
          testId="filter-model"
        />
        <Button
          variant="ghost"
          size="sm"
          disabled={!anyFilter}
          onClick={() => onChange({ checks: null, review: null, prompt: null, model: null })}
          className="h-8 text-xs text-slate-400"
          data-testid="filters-reset"
        >
          {TRACES_TEXT.reset}
        </Button>
      </form>
    </>
  );
};

type RunFiltersProps = {
  list: AiRunList | null;
  range: RangeKey;
  filters: RunFilterState;
  onChange: (filters: RunFilterState) => void;
};
