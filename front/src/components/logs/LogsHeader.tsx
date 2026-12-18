import { LEVEL_INK } from "@components/logs/levelInk";
import { formatCount } from "@lib/format";
import { cn } from "@lib/utils";
import { LOGS_TEXT } from "@text/logs";

import type { LogsHeaderProps } from "@components/logs/interfaces/logsScreenTypes";

const LEVELS = ["info", "warn", "error"] as const;

/**
 * The screen's title and its per-level counters (IKN-129): the histogram's buckets summed, so the
 * chips and the bars below them are one count, over the same filters and window.
 */
export const LogsHeader = ({ histogram }: LogsHeaderProps) => {
  const total = (level: (typeof LEVELS)[number]) =>
    histogram ? histogram.buckets.reduce((sum, bucket) => sum + bucket[level], 0) : null;

  return (
    <header className="flex flex-wrap items-center gap-3 px-4 pt-4">
      <h1 className="font-display text-2xl font-semibold text-slate-50">{LOGS_TEXT.title}</h1>
      {LEVELS.map((level) => {
        const n = total(level);
        const { chip, Icon } = LEVEL_INK[level];
        return n === null ? null : (
          <span
            key={level}
            className={cn(
              "flex animate-fade items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-xs",
              chip,
            )}
            data-testid="level-counter"
            data-level={level}
          >
            <Icon
              className="size-3"
              aria-hidden="true"
            />
            {LOGS_TEXT.levelCount(level, formatCount(n))}
          </span>
        );
      })}
    </header>
  );
};
