"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@components/ui/toggle-group";
import { useTimeRange } from "@lib/chassisState";
import { isRangeKey, RANGE_KEYS } from "@lib/timeRange";
import { TOUR_ANCHOR } from "@lib/tourState";
import { SHELL_TEXT } from "@text/shell";
import { ChevronDown } from "lucide-react";

/**
 * The period every screen reads (IKN-128, `ANSWERS.md` §9). A segmented control from 768 px, a
 * menu under it, where five buttons do not fit beside the search.
 */
export const PeriodToggle = () => {
  const [range, setRange] = useTimeRange();
  const pick = (value: string) => {
    if (isRangeKey(value)) void setRange(value);
  };

  return (
    <>
      <ToggleGroup
        type="single"
        value={range}
        onValueChange={pick}
        variant="outline"
        size="sm"
        aria-label={SHELL_TEXT.periodLabel}
        className="hidden md:flex"
        data-testid="range-group"
        data-tour={TOUR_ANCHOR.range}
      >
        {RANGE_KEYS.map((key) => (
          <ToggleGroupItem
            key={key}
            value={key}
            className="h-7 border-ink-800 px-2 font-mono text-micro text-slate-400 transition-colors duration-150 data-[state=on]:bg-ink-800 data-[state=on]:text-slate-50"
            data-testid="range-button"
            data-range={key}
          >
            {key}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <DropdownMenu>
        <DropdownMenuTrigger
          className="flex h-7 items-center gap-1 rounded-md border border-ink-800 px-2 font-mono text-micro text-slate-200 md:hidden"
          aria-label={SHELL_TEXT.periodLabel}
        >
          {range}
          <ChevronDown
            className="size-3 text-slate-400"
            aria-hidden="true"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-20 border-ink-800"
        >
          <DropdownMenuRadioGroup
            value={range}
            onValueChange={pick}
          >
            {RANGE_KEYS.map((key) => (
              <DropdownMenuRadioItem
                key={key}
                value={key}
                className="font-mono text-xs"
              >
                {key}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
