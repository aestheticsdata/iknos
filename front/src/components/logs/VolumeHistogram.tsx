"use client";

import { Hatch, HatchedRect } from "@components/charts/Hatch";
import { useElementSize } from "@components/charts/hooks/useElementSize";
import { Button } from "@components/legacyUi/Button";
import { Pending } from "@components/legacyUi/Pending";
import { Tooltip, TooltipBlock } from "@components/legacyUi/Tooltip";
import { useCursorHover } from "@components/legacyUi/useCursorHover";
import { barSpan } from "@lib/charts/barGeometry";
import { formatCount } from "@lib/format";
import { cn } from "@lib/utils";
import { intervalLabel, timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { LOGS_TEXT } from "@text/logs";
import { useId, useRef, useState } from "react";

import type { Bucket, Histogram } from "@lib/logTypes";

/**
 * The volume histogram — IKN-12 §2, design doc §5.1 item 2.
 *
 * Presentational and nothing else: it draws the `Histogram` it is handed and says which bucket was
 * clicked. Fetching, retrying and pinning the window all stay in the panel above, because the same
 * query drives the table underneath (`@lib/logQuery` — one builder, three consumers) and a chart
 * holding its own copy of the filters would eventually summarise a different search than the rows
 * it is sitting on top of.
 *
 * **No `surface` prop, on purpose.** §3.1 puts the log stream on the dark ramp — it is the one
 * place in the product where you are genuinely in a terminal — so there is no light variant of this
 * chart to choose between, and a prop offering one would be a decision nobody is allowed to make.
 * Every colour below is `chassis-*` or `histogram-*` for that reason.
 */

/**
 * The three series, bottom to top: info, warn, then error against the empty space above the bar.
 *
 * These are the **histogram's own three** (`--color-histogram-*` in `styles/tokens/colors.css`),
 * not the chassis state ramp. §3.2 gives bars their own error/warn/info in as many words: the ramp
 * is tuned to stay legible as 10.5px text, and these are read as areas of fill thirty pixels tall,
 * which is a different problem. What both sets have in common is that neither is the accent —
 * green is the identity, and §3.2 forbids a chart spending it as a neutral series colour, which is
 * exactly what `info` would be doing here.
 *
 * The classes are written out rather than built as `fill-histogram-${key}`: an interpolated class
 * is one Tailwind's scanner never sees and never emits, and a `<rect>` with no fill rule is not
 * invisible — it is **black**, so the failure would ship as a chart of black bars.
 */
const SERIES = [
  { key: "info", ink: "text-histogram-info" },
  { key: "warn", ink: "text-histogram-warn" },
  { key: "error", ink: "text-histogram-error" },
] as const satisfies readonly { key: keyof Omit<Bucket, "t">; ink: string }[];

/**
 * The chart's pixels (IKN-86): a 6px lane on top for the anomaly tick, 33px of bars, and the 1px
 * baseline under them. The width is measured, and every bar is placed on whole pixels with a 1px
 * gap, the same as every other count chart in the app (`@lib/charts/barGeometry`). The chart used
 * to be drawn in bucket units and stretched, and its gaps blurred into the bars.
 */
const BAR_PX = 33;
const MARKER_PX = 6;
const CHART_PX = MARKER_PX + BAR_PX + 1;

/**
 * A segment that has any lines in it never rounds away to nothing.
 *
 * One error inside four thousand info lines is 0.008px tall and is also the entire reason someone
 * opened this view; drawing it as absent would make the chart lie in the one direction it must not.
 * A non-empty segment therefore gets a floor of one unit, and if those floors push a stack past the
 * top of the chart the whole stack is scaled back to fit rather than clipped — a clipped stack
 * would silently understate the tallest bucket, which is the one being compared against.
 */
const MIN_SEGMENT = 1.5;

/**
 * **The anomaly rule, in full.** Deliberately arithmetic a reader can redo in their head — IKN-12
 * says no clever detection, and a marker nobody can explain is worse than no marker at all.
 *
 * For each bucket, take the mean error count of *all the other* buckets in the window and subtract
 * it from this bucket's own. The largest of those positive differences wins. Excluding the
 * candidate from its own baseline matters at these window sizes: with sixty buckets a single spike
 * drags the plain mean up by enough to hide itself.
 *
 * It declines to mark anything — draws no marker at all — when any of these is true:
 *  - the window has fewer than `ANOMALY_MIN_BUCKETS` buckets, because "furthest above the rest of
 *    the window" needs a rest of the window to be above;
 *  - the winner is fewer than `ANOMALY_MIN_EXCESS` errors above that mean, which is the floor below
 *    which a marker is just pointing at sampling noise;
 *  - the winner is under `ANOMALY_MIN_RATIO`× the ambient rate, so a window that is uniformly on
 *    fire gets no marker rather than an arbitrary one of its sixty equally bad buckets.
 *
 * The number it reports is the excess, not the count: `+18 err` reads as *eighteen more than usual
 * here*, which is the fact worth putting on the axis.
 */
const ANOMALY_MIN_BUCKETS = 8;
const ANOMALY_MIN_EXCESS = 3;
const ANOMALY_MIN_RATIO = 2;

const findAnomaly = (buckets: readonly Bucket[]): { index: number; excess: number } | null => {
  if (buckets.length < ANOMALY_MIN_BUCKETS) return null;

  const total = buckets.reduce((sum, bucket) => sum + bucket.error, 0);

  let index = -1;
  let excess = 0;
  let ambient = 0;

  for (const [i, bucket] of buckets.entries()) {
    const others = (total - bucket.error) / (buckets.length - 1);
    const above = bucket.error - others;
    if (above > excess) {
      index = i;
      excess = above;
      ambient = others;
    }
  }

  if (index < 0 || excess < ANOMALY_MIN_EXCESS) return null;
  if (buckets[index].error < ANOMALY_MIN_RATIO * ambient) return null;

  return { index, excess: Math.round(excess) };
};

/*
 * The axis label formatter is `timeLabel` in `@lib/zone`, shared with the table's time column.
 *
 * It used to live here, hardcoded to UTC, and the comment it carried is worth keeping because it
 * is still the rule: the axis said `17:18` while the row it pointed at said `15:23`, two clocks
 * for one dataset, one panel apart. Whichever zone wins has to win everywhere here — which is why
 * both surfaces now read one `tz` out of one provider instead of each deciding for itself.
 *
 * Seconds only when a bucket is under a minute, because `02:14:00` repeated across a 24h range is
 * noise, and `02:14` on a 30-second bucket is a label that names two different bars.
 */

/** One drawn bucket: its geometry, its bounds, and the sentence a screen reader gets. */
type Column = {
  key: string;
  /**
   * `null` only if the API sent a `t` that will not parse. The bar still draws — the x-axis must
   * cover the whole range whatever happens — but the button is disabled rather than reached for,
   * since the alternative is `new Date(NaN).toISOString()` throwing and taking the panel with it.
   */
  bounds: { from: string; to: string } | null;
  label: string;
  /** Both ends of the interval — `18:08 → 18:13`. The tooltip's subject, and the head of `name`. */
  span: string;
  name: string;
  /** The bucket's own three counts, so the bubble can tabulate what the bar's height is worth. */
  counts: Bucket;
  /** Each level's height in pixels, bottom to top, in `SERIES` order. */
  heights: number[];
};

/**
 * What one bucket says under the pointer.
 *
 * **The bar's height is a share of the tallest bucket in the window and of nothing else** — the
 * scale is re-derived every time the range changes, so the same 30px stack is 40 lines on one range
 * and 40 000 on the next. Until this bubble existed the only way to read a number off this chart
 * was to click it and count the rows underneath.
 *
 * The total is a row rather than a heading because it is what the *height* is, and the three
 * levels above it are what the three bands are: read down, the block is the bar taken apart.
 * Errors first, because that is what anyone is here for.
 *
 * `context` is the caller's, and it is the one line that differs between the bars and the anomaly
 * marker on the axis — the same interval, reached two ways, saying why you would click it.
 */
const BucketTip = ({ column, context, excess }: { column: Column; context: string; excess?: number }) => (
  <TooltipBlock
    subject={column.span}
    context={context}
    rows={[
      { label: LOGS_TEXT.bucketRows.error, value: formatCount(column.counts.error) },
      { label: LOGS_TEXT.bucketRows.warn, value: formatCount(column.counts.warn) },
      { label: LOGS_TEXT.bucketRows.info, value: formatCount(column.counts.info) },
      {
        label: LOGS_TEXT.bucketRows.lines,
        value: formatCount(column.counts.error + column.counts.warn + column.counts.info),
      },
      /* Only on the marker, and it is the one number here that is not a count but a comparison —
         `+18` is eighteen more errors than the rest of the window averages, which is the whole
         claim the ▲ on the axis is making. */
      ...(excess === undefined ? [] : [{ label: LOGS_TEXT.bucketRows.excess, value: `+${formatCount(excess)}` }]),
    ]}
  />
);

export const VolumeHistogram = ({
  histogram,
  loading,
  error,
  onSelectBucket,
  onRetry,
}: {
  histogram: Histogram | null;
  loading: boolean;
  error: string | null;
  onSelectBucket: (bounds: { from: string; to: string }) => void;
  onRetry: () => void;
}) => {
  /**
   * One tab stop for the whole chart, arrows to move inside it — the toolbar pattern.
   *
   * Sixty-odd buckets are sixty-odd tab stops between the query bar and the log table, which is
   * keyboard-*reachable* and keyboard-*hostile*, and this chassis is navigated by keyboard first
   * (§U5). A screen reader in browse mode still walks every bucket, because `tabindex="-1"` takes
   * an element out of the tab order and not out of the accessibility tree.
   */
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  /*
   * The pointer's bucket, which is **not** `active`.
   *
   * They answer different questions and are allowed to disagree: `active` is where the keyboard is
   * and survives the pointer leaving, and this is what is under the cursor right now. Driving one
   * off the other would either move the tab stop by waving the mouse across the chart, or leave a
   * bubble open over a bucket nobody is pointing at.
   */
  const { hover, move, clear } = useCursorHover<number>();

  /* One zone for the axis and the rows beneath it — see the note above `Column`. */
  const { tz } = useZone();

  const { ref: plot, width } = useElementSize<HTMLDivElement>();
  const hatchId = useId().replace(/:/g, "");

  const peak = histogram?.buckets.reduce((max, b) => Math.max(max, b.error + b.warn + b.info), 0) ?? 0;
  const unit = peak > 0 ? BAR_PX / peak : 0;

  const columns: Column[] = (histogram?.buckets ?? []).map((bucket) => {
    const bucketMs = histogram?.bucketMs ?? 0;
    const start = Date.parse(bucket.t);
    const end = start + bucketMs;
    const usable = Number.isFinite(start);

    const raw = SERIES.map(({ key }) => (bucket[key] === 0 ? 0 : Math.max(MIN_SEGMENT, bucket[key] * unit)));
    const stack = raw.reduce((sum, height) => sum + height, 0);
    const fit = stack > BAR_PX ? BAR_PX / stack : 1;

    const label = timeLabel(start, bucketMs, tz);
    const span = intervalLabel(start, bucketMs, tz);

    return {
      key: bucket.t,
      bounds: usable ? { from: new Date(start).toISOString(), to: new Date(end).toISOString() } : null,
      label,
      span,
      counts: bucket,
      /*
       * The counts are on the button rather than in the SVG's title: `role="img"` collapses
       * everything under it to one string, so the only way per-bucket detail reaches a screen
       * reader is through the controls layered over the chart. Errors are named first because
       * that is the number the marker is about and the number anyone is here for.
       */
      name: `${span} · ${bucket.error} error · ${bucket.warn} warn · ${bucket.info} info · ${LOGS_TEXT.bucketHint}`,
      heights: raw.map((height) => height * fit),
    };
  });

  /* The newest bucket is still filling while the range ends now, and is hatched (IKN-86). */
  const lastStart = histogram?.buckets.length ? Date.parse(histogram.buckets[histogram.buckets.length - 1].t) : null;
  const partialIndex =
    histogram && lastStart !== null && lastStart + histogram.bucketMs > Date.now() ? columns.length - 1 : null;

  const anomaly = histogram ? findAnomaly(histogram.buckets) : null;

  const focusBucket = (index: number, count: number) => {
    const next = Math.max(0, Math.min(count - 1, index));
    setActive(next);
    buttons.current[next]?.focus();
  };

  // A window that shrank under the cursor must not leave the tab stop on a bucket that is gone.
  const roving = Math.min(active, Math.max(columns.length - 1, 0));

  const silent = histogram?.buckets.every((b) => b.error + b.warn + b.info === 0) ?? false;
  const marker = anomaly ? columns[anomaly.index] : undefined;

  return (
    <div
      className="flex flex-col gap-1"
      data-testid="histogram"
    >
      {/*
       * Fixed height, exactly `CHART_PX` of it: the table below depends on it for not jumping a row
       * every time the chart swaps between loading, empty and drawn. Every state below fills this box.
       */}
      <div className="relative h-[40px]">
        {error ? (
          <div className="absolute inset-0 flex items-center justify-center gap-2">
            {/* The raw message is worth keeping, but in the bubble — the user gets the sentence. */}
            <Tooltip
              mode="hover"
              content={error}
              className="text-micro text-chassis-error"
              tabIndex={0}
            >
              {LOGS_TEXT.histogramFailed}
            </Tooltip>
            <Button
              variant="quiet"
              onClick={onRetry}
              data-testid="histogram-retry"
              className="h-6 px-2 text-label"
            >
              {LOGS_TEXT.retry}
            </Button>
          </div>
        ) : !histogram ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-micro text-chassis-text-dim">
              {/* The mark, because this branch and the `noVolume` one below it were the same
                  div, span and classes character for character (IKN-57). */}
              <Pending>{LOGS_TEXT.loading}</Pending>
            </span>
          </div>
        ) : silent ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              data-testid="histogram-empty"
              className="text-micro text-chassis-text-dim"
            >
              {LOGS_TEXT.noVolume}
            </span>
          </div>
        ) : (
          <>
            <div
              ref={plot}
              className="pointer-events-none absolute inset-0"
            >
              {width > 0 && (
                <svg
                  width={width}
                  height={CHART_PX}
                  role="img"
                  /*
                   * Dimmed rather than replaced while a refetch is in flight. Every keystroke in the
                   * query bar refetches, and blanking a chart that is about to be redrawn with almost
                   * the same shape reads as breakage rather than as work in progress.
                   */
                  className={cn("block transition-opacity duration-150 ease-out", loading && "opacity-60")}
                >
                  <title>{LOGS_TEXT.histogramLabel}</title>
                  {SERIES.map((series, level) => (
                    <g
                      key={series.key}
                      className={series.ink}
                      fill="currentColor"
                    >
                      {partialIndex !== null && (
                        <Hatch
                          id={`${hatchId}-${series.key}`}
                          ink={series.ink}
                        />
                      )}
                      {columns.map((column, index) => {
                        const height = column.heights[level];
                        if (height === 0) return null;
                        const below = column.heights.slice(0, level).reduce((sum, h) => sum + h, 0);
                        const span = barSpan(index, columns.length, width);
                        const y = MARKER_PX + BAR_PX - below - height;
                        return index === partialIndex ? (
                          <HatchedRect
                            key={column.key}
                            x={span.x}
                            y={y}
                            width={span.width}
                            height={height}
                            patternId={`${hatchId}-${series.key}`}
                          />
                        ) : (
                          <rect
                            key={column.key}
                            x={span.x}
                            y={y}
                            width={span.width}
                            height={height}
                          />
                        );
                      })}
                    </g>
                  ))}
                  <rect
                    x={0}
                    y={MARKER_PX + BAR_PX}
                    width={width}
                    height={1}
                    className="fill-chart-spark-axis"
                  />
                  {anomaly && (
                    /* A tick the width of the bar it belongs to, in the lane reserved above the bars,
                       so the words on the axis have something to point at. */
                    <rect
                      x={barSpan(anomaly.index, columns.length, width).x}
                      y={1}
                      width={barSpan(anomaly.index, columns.length, width).width}
                      height={3}
                      className="fill-chassis-info"
                    />
                  )}
                </svg>
              )}
            </div>

            {/*
             * The buckets are real buttons layered over the drawing, not `<rect>`s with handlers: a
             * rect cannot be tabbed to, cannot be pressed with the keyboard and has no accessible
             * name. Each one spans the full height of the chart, which is what makes an empty
             * interval clickable dead space instead of a zero-pixel target nobody can hit.
             */}
            {/* `onMouseLeave` on the strip rather than on each button: leaving one bucket for the
                next fires a leave before the enter, and a bubble that closes and reopens between
                every pair of bars flickers its way across the chart. */}
            {/* ⚠️ `data-bucket` is the bucket's own start (`column.key`, the API's ISO `t`), and it is
                the only stable handle here: the `aria-label` carries the three live counts, which
                move with every refetch and with the tail. Never select on the name. */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: the strip is a container of real
                buttons and gains nothing but the pointer's exit — every bucket's numbers are on its
                own button's accessible name, which is how the keyboard already reads them */}
            <div
              className="absolute inset-0 flex"
              onMouseLeave={clear}
              data-testid="histogram-strip"
            >
              {columns.map((column, index) => (
                <button
                  key={column.key}
                  type="button"
                  ref={(node) => {
                    buttons.current[index] = node;
                  }}
                  tabIndex={index === roving ? 0 : -1}
                  disabled={column.bounds === null}
                  aria-label={column.name}
                  data-testid="histogram-bucket"
                  data-bucket={column.key}
                  onFocus={() => setActive(index)}
                  /* Enter as well as move — a pointer that lands on a bucket and stops moving is
                     still pointing at it. */
                  onMouseEnter={move(index)}
                  onMouseMove={move(index)}
                  onClick={() => column.bounds && onSelectBucket(column.bounds)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft") focusBucket(index - 1, columns.length);
                    else if (event.key === "ArrowRight") focusBucket(index + 1, columns.length);
                    else if (event.key === "Home") focusBucket(0, columns.length);
                    else if (event.key === "End") focusBucket(columns.length - 1, columns.length);
                    else return;
                    event.preventDefault();
                  }}
                  className="min-w-0 flex-1 transition-colors duration-150 ease-out hover:bg-chassis-text/10"
                />
              ))}
            </div>

            {/*
             * Guarded on the column still existing: the window can shrink under a resting cursor —
             * a narrower range, or a refetch that returns fewer buckets — and the index the pointer
             * last reported would then be past the end of the array.
             */}
            <Tooltip
              mode="cursor"
              point={hover}
            >
              {hover && columns[hover.data] ? (
                <BucketTip
                  column={columns[hover.data]}
                  context={LOGS_TEXT.bucketHint}
                />
              ) : null}
            </Tooltip>
          </>
        )}
      </div>

      {/*
       * The axis, and the marker's words, on one fixed-height row — §5.1's
       * `01:59:38 · 02:04 · 02:09 · ▲ 02:14:37 · +18 err`. The ticks are spread by `justify-between`
       * rather than positioned over their bars: at three labels across sixty buckets the difference
       * is a couple of pixels, and the row has to hold its height in every state anyway, which
       * absolute positioning inside a collapsing row does not.
       */}
      {/* The ticks flash with the rows they point at — IKN-47. The row holds the ink and each tick
          holds the flash, which is what lets `ik-zone-flash` mix from `currentcolor` without any of
          them naming a colour. */}
      <div className="flex h-[14px] items-center justify-between text-kicker tabular-nums text-chassis-text-dim">
        {columns.length > 0 && (
          <>
            <span className="ik-zone-flash ik-zone-lift">{columns[0].label}</span>
            {/* Below six buckets the two middle ticks would repeat the first one back at you. */}
            {columns.length >= 6 && (
              <>
                <span className="ik-zone-flash ik-zone-lift">{columns[Math.floor(columns.length / 3)].label}</span>
                <span className="ik-zone-flash ik-zone-lift">
                  {columns[Math.floor((columns.length * 2) / 3)].label}
                </span>
              </>
            )}
            {marker && anomaly ? (
              /*
               * The marker is a button, because the interval it names is the one anybody wants to
               * open next and reaching it otherwise means arrowing across sixty buckets counting
               * bars.
               *
               * It carried `anomalyHint` in its accessible name alone, for a reason that has since
               * stopped being true: this row is fourteen pixels tall at the top of a panel that
               * clips its overflow, so the old CSS-positioned tip would have been drawn where it
               * could not be seen. The bubble portals to `<body>` — no ancestor can clip it — so
               * the sentence explaining why *this* bar is marked is now readable by the people who
               * were looking straight at it, and not only by a screen reader.
               */
              <Tooltip
                mode="hover"
                content={
                  <BucketTip
                    column={marker}
                    context={LOGS_TEXT.anomalyHint}
                    excess={anomaly.excess}
                  />
                }
              >
                <button
                  type="button"
                  onClick={() => marker.bounds && onSelectBucket(marker.bounds)}
                  disabled={marker.bounds === null}
                  aria-label={`${marker.label} · ${LOGS_TEXT.anomaly(anomaly.excess)} · ${LOGS_TEXT.anomalyHint}`}
                  data-testid="histogram-anomaly"
                  data-bucket={marker.key}
                  className="text-chassis-info transition-[filter] duration-150 ease-out hover:brightness-125"
                >
                  <span aria-hidden="true">▲ </span>
                  {/* Only the timestamp, not the count beside it: the excess did not move when the
                      zone did, and a flash on it would say it had. Its resting ink is the button's
                      `chassis-info`, which is a third one and needs no more configuration than the
                      other two. */}
                  <span className="ik-zone-flash ik-zone-lift">{marker.label}</span> ·{" "}
                  {LOGS_TEXT.anomaly(anomaly.excess)}
                </button>
              </Tooltip>
            ) : (
              <span>{columns[columns.length - 1].label}</span>
            )}
          </>
        )}
      </div>
    </div>
  );
};
