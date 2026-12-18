"use client";

import { boundsFor, DEFAULT_RANGE, isRangeKey } from "@lib/timeRange";
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { useCallback, useMemo, useState } from "react";

import type { Bounds, RangeKey } from "@lib/timeRange";

/**
 * **The one place a log query is built.** — IKN-12 §1.
 *
 * The search, the histogram and the live tail take the same parameters and must interpret them
 * identically. The API enforces half of that (`nest-api/src/logs/log-query.ts` parses once for all
 * four routes); this file is the other half. Three consumers, one builder — otherwise the
 * histogram totals stop matching the list under it, and the tail shows lines the bar above it
 * excludes, and nobody notices until the numbers are being trusted.
 *
 * Everything lives in the URL. A search is then a link: it survives a reload, it is shareable, and
 * the back button walks the history of what was being looked at, which is what anyone debugging at
 * 3am reaches for without thinking about it.
 */

/**
 * The filter vocabulary, matching the API's query parameters one-for-one.
 *
 * `service` is deliberately the same parameter the rail already writes (`@lib/chassisState`), not a
 * second one: picking a service in the rail *is* setting this filter, and two keys meaning the same
 * thing would drift the moment one of them was set from the other place.
 */
export const LOG_FILTER = {
  service: "service",
  level: "level",
  route: "route",
  status: "status",
  q: "q",
  ip: "ip",
  traceId: "traceId",
} as const;

export type LogFilterKey = (typeof LOG_FILTER)[keyof typeof LOG_FILTER];

/** The keys in chip order — the order the bar draws them and the query string lists them. */
export const LOG_FILTER_KEYS: readonly LogFilterKey[] = Object.values(LOG_FILTER);

export type LogFilterValues = Record<LogFilterKey, string | null>;

/**
 * A filter that is off keeps its value.
 *
 * The ticket is specific about this and it is the whole behaviour of the token bar: `×` when
 * active, `+` when not, dimmed either way, and never a value you have to retype. So "off" cannot
 * be modelled by clearing the parameter — it is a second, separate piece of state naming which
 * keys are currently not applied.
 *
 * In the URL that reads `?service=pfa-api&off=service`: the value is still there to be switched
 * back on, and a link shared in that state reopens showing exactly what the sender was looking at.
 */
const offParser = parseAsArrayOf(parseAsStringLiteral(LOG_FILTER_KEYS)).withDefault([]);

/**
 * The `off` list on its own, because `service` has a second writer.
 *
 * The rail sets `service` through `@lib/chassisState` rather than through `setValue` below — that
 * is deliberate, the two are the same parameter — but "off" is a *companion* of the value, and a
 * writer that sets one without the other leaves the pair inconsistent: the chip keeps saying `+`,
 * `buildLogQuery` keeps dropping the key, and the rail is inert with no visible reason why. So the
 * list is exported as its own hook and the rail maintains the same invariant `setValue` does,
 * against the same parser, instead of hard-coding the parameter name a second time.
 */
export const useFilterOff = () => useQueryState("off", offParser);

const valueParsers = {
  service: parseAsString,
  level: parseAsString,
  route: parseAsString,
  status: parseAsString,
  q: parseAsString,
  ip: parseAsString,
  traceId: parseAsString,
};

/**
 * An explicit window, set by clicking a histogram bucket, which the range buttons cannot express.
 *
 * When both are present they win over `range`. Stored as ISO strings rather than as a synthetic
 * range key because the bucket is an arbitrary interval — `02:14:37 + 30s` is not `15m`, and
 * rounding it to one would move the very bar the user clicked on.
 *
 * `at` is a further, optional third value — the instant a "jump to time" targeted, if that is how
 * this window was pinned (IKN-59). A bucket click never sets it: its window already *is* the
 * interval the reader asked for, with nothing before or after it inside `[from, to)` worth paging
 * toward. A jump's window is different on purpose — `from`/`to` still bound the query, but `at`
 * marks a point *inside* that range for the search endpoint to seed a page at, and for the newer
 * and older chains either side of it to both know where they started from.
 */
const windowParsers = { from: parseAsString, to: parseAsString, at: parseAsString };

export type LogQueryState = {
  values: LogFilterValues;
  off: readonly LogFilterKey[];
  /** The window actually in force, always both bounds — the API rejects anything else. */
  bounds: Bounds;
  /** True when the window came from a histogram click or a jump, rather than from the range buttons. */
  pinned: boolean;
  /** The instant a "jump to time" targeted, or `null` for every other way a window gets pinned. */
  anchor: string | null;
};

/** Whether a key is currently applied: it has a value *and* has not been switched off. */
export const isFilterActive = (state: LogQueryState, key: LogFilterKey): boolean =>
  Boolean(state.values[key]) && !state.off.includes(key);

/**
 * The query string every consumer sends. **The only function that writes one.**
 *
 * `cursor` and `limit` are the caller's business — pagination belongs to the list and to nothing
 * else — so they are appended by `logSearchUrl` rather than living in the shared shape.
 *
 * A key that is off contributes nothing, exactly as if it had never been set: the API's parser
 * treats an absent parameter and an empty one the same way, but sending `?service=` and relying on
 * that is asking a remote coincidence to hold.
 */
export const buildLogQuery = (state: LogQueryState): URLSearchParams => {
  // Both bounds, unconditionally and first. `log_entry` is partitioned by day and the range
  // predicate is what lets MySQL discard whole partitions before evaluating anything else; the API
  // answers 400 without them, and the UI must never be able to ask.
  const params = new URLSearchParams({ from: state.bounds.from, to: state.bounds.to });

  for (const key of LOG_FILTER_KEYS) {
    const value = state.values[key];
    if (value && !state.off.includes(key)) params.set(key, value);
  }

  return params;
};

/**
 * `dir` and a page's position within it — `cursor` to continue one already in hand, or (only when
 * there is no cursor yet) `state.anchor` to seed the very first page at the jump target instead of
 * at `to`. A caller paging toward older rows never needs to say so; `"before"` is the API's own
 * default and every call before IKN-59 already omitted it.
 */
export const logSearchUrl = (
  state: LogQueryState,
  opts: { cursor?: string | null; limit?: number; dir?: "before" | "after" } = {},
): string => {
  const params = buildLogQuery(state);
  if (opts.dir === "after") params.set("dir", "after");
  if (opts.cursor) params.set("cursor", opts.cursor);
  // Only when there is no cursor: a cursor is a page already in hand and a more precise
  // continuation than the anchor that started the chain, and the API prefers it for the same
  // reason (`resolveCursor`, nest-api/src/logs/log-query.ts).
  else if (state.anchor) params.set("at", state.anchor);
  if (opts.limit) params.set("limit", String(opts.limit));
  return `/logs?${params}`;
};

export const logHistogramUrl = (state: LogQueryState): string => `/logs/histogram?${buildLogQuery(state)}`;

/** Hits per client address under the same filters — the grouping panel (IKN-72). */
export const logIpGroupsUrl = (state: LogQueryState): string => `/logs/ips?${buildLogQuery(state)}`;

/** One address's whois (IKN-73). No range: who an address belongs to does not depend on the view's. */
export const whoisUrl = (ip: string): string => `/whois/${encodeURIComponent(ip)}`;

/**
 * The tail's URL, built from the same state as the list above it.
 *
 * `to` is sent and the server deliberately ignores it — a `to` taken from the search bar is in the
 * past by the time the first line arrives, so honouring it would make the tail silently emit
 * nothing, which reads exactly like a system that has gone quiet. Sending the same string to all
 * three routes is worth more than trimming one parameter the server has already decided about.
 */
export const logStreamUrl = (state: LogQueryState): string => `/logs/stream?${buildLogQuery(state)}`;

/**
 * One row in full, for the line that was expanded (IKN-58).
 *
 * **The window is the row's own millisecond, not the panel's range** — the one builder here that
 * does not read `LogQueryState`, and deliberately.
 *
 * The endpoint needs bounds because `log_entry` is keyed `(id, ts)` on a table partitioned by day:
 * without them the point read is a point read of every partition in the retention window. But
 * *which* bounds is the caller's to choose, and the panel's are the wrong ones. They move —
 * `refresh` re-takes `now` and every relative range slides with it — so a line expanded at the
 * bottom of a 15-minute window would answer 404 a minute later, having aged out of a range it is
 * still visibly sitting in. The row's own timestamp cannot move, and it is a tighter prune than
 * the panel's range ever was.
 *
 * `+1 ms` because the endpoint compares `ts >= from AND ts < to` and `log_entry.ts` is a
 * `DATETIME(3)`: one millisecond is the smallest window that contains a row at all.
 */
export const logDetailUrl = (row: { id: string; ts: string }): string => {
  const at = new Date(row.ts);
  const params = new URLSearchParams({
    from: at.toISOString(),
    to: new Date(at.getTime() + 1).toISOString(),
  });
  return `/logs/entry/${encodeURIComponent(row.id)}?${params}`;
};

/** "Same message · 24 h" for one line (IKN-129): located like the detail, the day is the API's. */
export const logSimilarUrl = (row: { id: string; ts: string }): string => logDetailUrl(row).replace("?", "/similar?");

/**
 * The trace endpoint takes only the window — it is keyed by id, not by the filter set.
 *
 * **An unpinned window ends at `now`, not at the snapshot.** A relative range's `to` is taken when
 * the page loaded or was last refreshed, and the live tail keeps prepending rows newer than it — so
 * the rows at the top, the ones anyone clicks, carried trace ids the snapshot window could never
 * find, and every trace opened from the tail came back empty. A pinned window is a choice and is
 * kept as it is.
 */
export const logTraceUrl = (traceId: string, state: LogQueryState, now: Date = new Date()): string => {
  const to = state.pinned ? state.bounds.to : now.toISOString();
  const params = new URLSearchParams({ from: state.bounds.from, to });
  return `/logs/trace/${encodeURIComponent(traceId)}?${params}`;
};

/**
 * The filter state, and the operations the token bar performs on it.
 *
 * `now` is held in state rather than read at render. `boundsFor` is a pure function of an instant,
 * so calling it during render would produce a new `to` on every pass — a new query string, a new
 * fetch, and a render loop that never settles. It advances only when `refresh` is called, which is
 * the honest model anyway: a relative range is a snapshot taken when you asked for it.
 */
export const useLogQueryState = (): {
  state: LogQueryState;
  range: RangeKey;
  setValue: (key: LogFilterKey, value: string | null) => void;
  toggle: (key: LogFilterKey) => void;
  clear: (key: LogFilterKey) => void;
  /** Pin an explicit window — the histogram's bucket click. */
  setWindow: (bounds: Bounds) => void;
  /** Pin a window around an instant, anchored — the "jump to time" drawer (IKN-59). */
  jumpTo: (at: Date) => void;
  /** Back to the range buttons. */
  unpinWindow: () => void;
  /** Re-take `now`, and with it every relative bound. */
  refresh: () => void;
} => {
  const [values, setValues] = useQueryStates(valueParsers);
  const [off, setOff] = useFilterOff();
  const [window, setWindowParams] = useQueryStates(windowParsers);
  const [range] = useQueryState("range", parseAsString);
  const [now, setNow] = useState(() => new Date());

  // The constant, not a literal. `useTimeRange` in `@lib/chassisState` defaults the same
  // parameter through nuqs, so a second copy of the value here is two defaults that drift apart
  // silently — the range selector reading one window while the panel queries another.
  const rangeKey: RangeKey = isRangeKey(range) ? range : DEFAULT_RANGE;

  const pinned = Boolean(window.from && window.to);
  const anchor = window.at ?? null;

  const bounds = useMemo<Bounds>(
    () => (window.from && window.to ? { from: window.from, to: window.to } : boundsFor(rangeKey, now)),
    [window.from, window.to, rangeKey, now],
  );

  const state = useMemo<LogQueryState>(
    () => ({ values, off, bounds, pinned, anchor }),
    [values, off, bounds, pinned, anchor],
  );

  const setValue = useCallback(
    (key: LogFilterKey, value: string | null) => {
      void setValues({ [key]: value || null });
      // Setting a value switches its chip back on. Typing into a filter you had just turned off and
      // seeing nothing happen is the one interaction this design could plausibly get wrong.
      if (value) void setOff((current) => current.filter((k) => k !== key));
    },
    [setValues, setOff],
  );

  const toggle = useCallback(
    (key: LogFilterKey) => {
      void setOff((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));
    },
    [setOff],
  );

  const clear = useCallback(
    (key: LogFilterKey) => {
      void setValues({ [key]: null });
      void setOff((current) => current.filter((k) => k !== key));
    },
    [setValues, setOff],
  );

  const setWindow = useCallback(
    // `at: null` even from the bucket path: a bucket click reuses the same URL slot a stale jump
    // may have left behind, and a bucket window carrying someone else's anchor would seed the
    // search endpoint's first page at a point outside — sometimes well outside — the interval
    // just clicked.
    (next: Bounds) => void setWindowParams({ from: next.from, to: next.to, at: null }),
    [setWindowParams],
  );

  /**
   * `to` is real "now", not `at` plus a margin. An earlier version of this capped `to` at the
   * target instant (plus a little headroom) precisely so the first page landed on it without a
   * long scroll — and that was the wrong axis to fix on: it made the target reachable at the cost
   * of making everything newer than it unreachable short of unpinning outright (IKN-59). `at`
   * fixes the same problem from the query side instead — it seeds the first page at the target
   * directly, whichever end of `[from, to)` that target sits near — which is what leaves `to`
   * free to be the real ceiling, and the newer-chain in `useLogSearch` free to page all the way up
   * to it.
   */
  const jumpTo = useCallback(
    (at: Date) => {
      // Read fresh here rather than from `now` above: that state is a deliberately *stale*
      // snapshot the relative range holds until `refresh` re-takes it, and a jump an hour into
      // that staleness must not hand the newer-chain a ceiling an hour behind the real one.
      const ceiling = new Date();
      void setWindowParams({ from: boundsFor(rangeKey, at).from, to: ceiling.toISOString(), at: at.toISOString() });
    },
    [setWindowParams, rangeKey],
  );

  const unpinWindow = useCallback(() => void setWindowParams({ from: null, to: null, at: null }), [setWindowParams]);

  const refresh = useCallback(() => setNow(new Date()), []);

  return { state, range: rangeKey, setValue, toggle, clear, setWindow, jumpTo, unpinWindow, refresh };
};
