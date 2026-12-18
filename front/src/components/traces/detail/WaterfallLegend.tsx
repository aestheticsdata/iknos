import { FAILED_INK, SPAN_INK } from "@components/traces/waterfall/spanInk";
import { SPAN_KIND } from "@lib/interfaces/spanKindTypes";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";

/** What the bar inks mean, under the waterfall (IKN-132): step, model call, check, human, failed. */
const ENTRIES = [
  { label: TRACES_TEXT.legend.step, bar: SPAN_INK[SPAN_KIND.step].bar },
  { label: TRACES_TEXT.legend.model, bar: SPAN_INK[SPAN_KIND.model].bar },
  { label: TRACES_TEXT.legend.gate, bar: SPAN_INK[SPAN_KIND.gate].bar },
  { label: TRACES_TEXT.legend.human, bar: SPAN_INK[SPAN_KIND.human].bar },
  { label: TRACES_TEXT.legend.failed, bar: FAILED_INK.bar },
];

export const WaterfallLegend = () => (
  <ul className="flex flex-none flex-wrap gap-4 border-t border-ink-800 px-4 py-2.5 text-xs text-slate-400">
    {ENTRIES.map((entry) => (
      <li
        key={entry.label}
        className="flex items-center gap-1.5"
      >
        <span
          aria-hidden="true"
          className={cn("h-2 w-3 rounded-xs", entry.bar)}
        />
        {entry.label}
      </li>
    ))}
  </ul>
);
