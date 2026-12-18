import { SIDE_INK } from "@components/traces/compare/sideInk";
import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { formatMicros } from "@lib/spanTimeline";
import { TRACES_TEXT } from "@text/traces";

import type { SideCardProps } from "@components/traces/compare/interfaces/compareScreenTypes";

/** One side's card: name, prompt and model, duration, model time, tokens in / out. */
export const SideCard = ({ side, summary }: SideCardProps) => (
  <article
    className="flex min-w-0 flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4"
    style={{ borderTopColor: SIDE_INK[side], borderTopWidth: 3 }}
    data-testid="compare-side"
    data-side={side}
  >
    <header className="flex items-baseline gap-2">
      <span
        className="font-display text-lg font-bold"
        style={{ color: SIDE_INK[side] }}
      >
        {TRACES_TEXT.compareSide[side]}
      </span>
      <span className="truncate font-mono text-sm text-slate-100">{summary.name}</span>
    </header>
    <p className="font-mono text-xs text-slate-400">
      {summary.prompt === null ? MISSING : `v${summary.prompt}`} · {summary.model ?? MISSING}
    </p>
    <dl className="grid grid-cols-3 gap-2 text-xs">
      {[
        [TRACES_TEXT.cardDuration, formatMicros(summary.durationUs)],
        [TRACES_TEXT.cardModelTime, formatMicros(summary.modelTimeUs)],
        [
          TRACES_TEXT.cardTokens,
          `${summary.tokensIn === null ? MISSING : formatCount(summary.tokensIn)} / ${
            summary.tokensOut === null ? MISSING : formatCount(summary.tokensOut)
          }`,
        ],
      ].map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col gap-0.5"
        >
          <dt className="text-micro text-slate-500">{label}</dt>
          <dd className="font-mono text-slate-100 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  </article>
);
