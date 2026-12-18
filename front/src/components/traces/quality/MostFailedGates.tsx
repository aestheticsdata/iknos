import { HBarList } from "@components/charts/kit/HBarList";
import { formatCount } from "@lib/format";
import { TRACES_TEXT } from "@text/traces";

import type { MostFailedGatesProps } from "@components/traces/quality/interfaces/qualityScreenTypes";

/** The gates that fail most, as horizontal bars (IKN-136). The table under it keeps the tickets. */
export const MostFailedGates = ({ failures }: MostFailedGatesProps) => (
  <section
    className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4"
    data-testid="quality-most-failed"
  >
    <h2 className="text-sm font-medium text-slate-200">{TRACES_TEXT.mostFailedTitle}</h2>
    <HBarList
      items={failures.slice(0, 8).map((pattern) => ({
        label: pattern.step === null ? pattern.gateLabel : `${pattern.step} · ${pattern.gateLabel}`,
        value: pattern.failures,
        color: "var(--color-red-500)",
      }))}
      formatValue={(value) => formatCount(Number(value))}
    />
  </section>
);
