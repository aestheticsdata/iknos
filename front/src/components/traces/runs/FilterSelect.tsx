"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/select";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

import type { FilterSelectProps } from "@components/traces/runs/interfaces/runsScreenTypes";

/** Radix refuses an empty item value, so "no filter" travels as this and becomes null on the way out. */
const ANY = "__any";

/**
 * One filter as a select-button (IKN-131): "Checks · failed" when set, "Checks" when not. The
 * label stays in the button so a row of them reads without headings.
 */
export const FilterSelect = ({ label, value, options, onChange, testId }: FilterSelectProps) => {
  const current = options.find((option) => option.value === value);

  return (
    <Select
      value={value ?? ANY}
      onValueChange={(next) => onChange(next === ANY ? null : next)}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        className={cn(
          "h-8 gap-1.5 border-ink-800 bg-ink-900 text-xs transition-colors duration-150",
          value !== null ? "border-cyan-700 text-slate-50" : "text-slate-400",
        )}
        data-testid={testId}
      >
        <SelectValue>
          {label}
          {current ? <span className="text-cyan-300"> · {current.label}</span> : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="border-ink-800">
        <SelectItem value={ANY}>{TRACES_TEXT.any}</SelectItem>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
