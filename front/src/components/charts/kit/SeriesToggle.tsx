"use client";

import { ToggleGroup, ToggleGroupItem } from "@components/ui/toggle-group";

import type { SeriesToggleProps } from "@components/charts/kit/interfaces/kitTypes";

/** A chart card's series switch (IKN-130: Visitors / Page views / Sources), the top bar's look. */
export const SeriesToggle = ({ value, options, onChange, label }: SeriesToggleProps) => (
  <ToggleGroup
    type="single"
    value={value}
    // Radix sends "" when the active item is pressed again: a switch always has one series on.
    onValueChange={(next) => {
      if (next) onChange(next);
    }}
    variant="outline"
    size="sm"
    aria-label={label}
  >
    {options.map((option) => (
      <ToggleGroupItem
        key={option.value}
        value={option.value}
        className="h-7 border-ink-800 px-2.5 text-xs text-slate-400 transition-colors duration-150 data-[state=on]:bg-ink-800 data-[state=on]:text-slate-50"
      >
        {option.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
