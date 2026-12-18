"use client";

import { TooltipBlock } from "@components/tooltip/TooltipBlock";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { formatDuration, formatValue } from "@lib/alertFormat";
import { TONE, TONE_FILL } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { timeOfDay } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ALERTS_TEXT } from "@text/alerts";

import type { AlertRow, AlertState, AlertTransition } from "@lib/alertTypes";
import type { Tone } from "@lib/interfaces/toneTypes";

/**
 * What the alert's state has been across the window — IKN-15 §2.
 *
 * **This is the whole reason `alert_state_change` is a table.** Without it a modal can say
 * "firing, since 14:02" and nothing else, which says nothing at all about an alert that has been
 * flapping every ten minutes since lunch — and telling those two apart is the only question this
 * band answers.
 *
 * Drawn from transitions rather than from samples: each one starts a segment that runs until the
 * next, so a quiet stretch is one wide block rather than four hundred identical marks. The window
 * before the first transition is the state the alert was in when the window opened, which is
 * `pending` at worst and is drawn as the neutral ground rather than guessed at.
 *
 * **Every one of those widths is a duration nothing on screen names.** The band is twelve pixels of
 * three colours over six hours, so "flapping every ten minutes since lunch" and "fired once at
 * 14:02" are two shapes a reader has to interpret by eye and cannot check. Under the pointer each
 * segment says which state it is, when it started and ended, how long it lasted, and what the
 * alert was reading when it changed — which is the sentence the band was drawn to make.
 */

const STATE_TONE: Record<AlertState, Tone> = { pending: TONE.warn, firing: TONE.error, resolved: TONE.ok };

export const StateBand = ({
  transitions,
  from,
  to,
  unit,
}: {
  transitions: AlertTransition[];
  from: string;
  to: string;
  /** The alert's own unit, so a transition's reading is `3.1%` and not a bare `3.1`. */
  unit: AlertRow["unit"];
}) => {
  const { tz } = useZone();

  const start = Date.parse(from);
  const end = Date.parse(to);
  const span = Math.max(1, end - start);

  if (transitions.length === 0) {
    return <p className="text-micro text-slate-500">{ALERTS_TEXT.historyEmpty}</p>;
  }

  // Each transition owns the stretch from where it happened to the next one, or to the window's
  // end. Clamped into the window: a transition on the boundary must not draw a negative width.
  const segments: Segment[] = transitions.map((transition, index) => {
    const at = Math.min(Math.max(Date.parse(transition.ts), start), end);
    const next = index + 1 < transitions.length ? Math.min(Date.parse(transitions[index + 1].ts), end) : end;

    return {
      key: `${transition.ts}-${transition.to}`,
      state: transition.to,
      at,
      /* The clamped end, which is the one the bubble may quote: a segment still running at the edge
         of the window ends *at the window*, and saying otherwise would report a transition that
         has not happened. */
      until: Math.max(at, next),
      value: transition.value,
      left: ((at - start) / span) * 100,
      width: (Math.max(0, next - at) / span) * 100,
    };
  });

  const tipOf = (segment: Segment) => (
    <TooltipBlock
      subject={ALERTS_TEXT.states[segment.state]}
      context={`${timeOfDay(new Date(segment.at).toISOString(), tz)} → ${timeOfDay(new Date(segment.until).toISOString(), tz)}`}
      rows={[
        { label: ALERTS_TEXT.bandRows.held, value: formatDuration(segment.until - segment.at) },
        /* The reading that caused the change, and only when there was one: a transition
           recorded with no value is a state change the engine made on an absence, which is
           not the same as one it made on a zero. */
        ...(segment.value === null
          ? []
          : [{ label: ALERTS_TEXT.bandRows.reading, value: formatValue(segment.value, unit) }]),
      ]}
    />
  );

  return (
    <div
      role="img"
      aria-label={ALERTS_TEXT.historyTitle}
      className="relative h-3 w-full overflow-hidden rounded-sm bg-ink-950"
      data-testid="state-band"
    >
      {/* `data-index` as well as the state: a flapping alert draws the same state several times
          over, and the position along the band is what tells one firing stretch from the next. */}
      {segments.map((segment, index) => (
        <Tooltip key={segment.key}>
          <TooltipTrigger asChild>
            <span
              className={cn(
                "absolute inset-y-0 transition-[left,width] duration-500 ease-data motion-safe:animate-draw-x",
                TONE_FILL[STATE_TONE[segment.state]],
              )}
              style={{ left: `${segment.left}%`, width: `${segment.width}%` }}
              data-testid="state-band-segment"
              data-state={segment.state}
              data-index={index}
            />
          </TooltipTrigger>
          <TooltipContent>{tipOf(segment)}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
};

/** One drawn stretch: which state, when it ran, and where it sits in the band. */
type Segment = {
  key: string;
  state: AlertState;
  at: number;
  until: number;
  value: number | null;
  left: number;
  width: number;
};
