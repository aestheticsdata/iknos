"use client";

import { Badge } from "@components/ui/badge";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import { Label } from "@components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { useCommand } from "@lib/commandState";
import { formatDuration } from "@lib/duration";
import { isFilterActive, LOG_FILTER_KEYS } from "@lib/logQuery";
import { FILTERABLE_LEVELS } from "@lib/logTypes";
import { TONE, TONE_BADGE, TONE_CHIP } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { defaultZonedInput, parseZonedInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { LOGS_TEXT } from "@text/logs";
import { useEffect, useId, useRef, useState } from "react";

import type { LogFilterKey, LogQueryState } from "@lib/logQuery";

/**
 * The token query bar — IKN-12 §1, design doc §5.1 item 1.
 *
 * **Presentational, deliberately.** It renders the filter state it is handed and calls back; the
 * URL, the fetching and the tail all live above it in `useLogQueryState`. That split is what lets
 * the bar be driven from a fixture — and it is also the honest shape, because the same filter set
 * feeds three endpoints and none of them belong to a bar.
 *
 * It is the top edge of the **dark** log window inset into the light work surface (§U3: the log
 * stream is the one place you are genuinely in a terminal), so everything here is theme D ink.
 */

/** A filter being composed, before it becomes a chip. Never more than one at a time — see `Drawer`. */
type Draft = { key: LogFilterKey; value: string };

/**
 * `level` is a **minimum** on the API, so the bare name lies.
 *
 * `level:warn` reads as "warnings" and quietly hides that the same query is also returning every
 * error and fatal under it — the exact misreading that makes someone believe a service is calm.
 * `≥ warn` costs two characters and cannot be misread.
 */
/** The drawers' field label and control, on theme D's inset ground. */
const DRAWER_LABEL = "text-micro font-normal text-slate-500";
const DRAWER_CONTROL = "h-7 w-full border-ink-700 bg-ink-950 text-xs data-[size=sm]:h-7";

const levelLabel = (level: string) => `≥ ${level}`;

const displayValue = (key: LogFilterKey, value: string) => (key === "level" ? levelLabel(value) : value);

export const QueryBar = ({
  state,
  services,
  onSetValue,
  onToggle,
  onClear,
  live,
  onToggleLive,
  tookMs,
  pinned,
  onUnpinWindow,
  onRefresh,
  onJumpToTime,
  ipGroupsOpen,
  onToggleIpGroups,
}: {
  state: LogQueryState;
  services: string[];
  onSetValue: (key: LogFilterKey, value: string | null) => void;
  onToggle: (key: LogFilterKey) => void;
  onClear: (key: LogFilterKey) => void;
  live: boolean;
  onToggleLive: () => void;
  tookMs: number | null;
  /** The window came from a histogram click. A separate prop from `state.pinned`: the bar renders
      what it is handed rather than deciding, and the two are the same value in the real view. */
  pinned: boolean;
  onUnpinWindow: () => void;
  onRefresh: () => void;
  /** Pin the window around an instant — the same mechanism a histogram bucket click drives. */
  onJumpToTime: (at: Date) => void;
  /** The hits-per-address panel under the histogram (IKN-72). */
  ipGroupsOpen: boolean;
  onToggleIpGroups: () => void;
}) => {
  const labelId = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const { tz } = useZone();
  const [jumpOpen, setJumpOpen] = useState(false);
  const jumpTriggerRef = useRef<HTMLButtonElement>(null);

  /**
   * `service` is dropped from the addable set when the registry is empty rather than offered as a
   * select with nothing in it: an empty dropdown is a dead end that reads like a loading bug, and
   * the rail is the other place this key gets set anyway.
   */
  const unset = LOG_FILTER_KEYS.filter((key) => !state.values[key] && (key !== "service" || services.length > 0));

  /**
   * The key being composed stays in its own dropdown even once it is no longer "unset" — the rail
   * writes `service` too (`@lib/chassisState`), so a value can arrive from outside mid-compose, and
   * a `<select>` whose value is absent from its options renders as some other key silently.
   */
  const keyOptions = draft && !unset.includes(draft.key) ? [draft.key, ...unset] : unset;

  /** Closed sets open on their first option, so the drawer is submittable the moment it appears. */
  const seedFor = (key: LogFilterKey): string =>
    key === "service" ? (services[0] ?? "") : key === "level" ? FILTERABLE_LEVELS[0] : "";

  /*
   * `/` — §6's "focus the query bar" (IKN-22).
   *
   * Registered here rather than passed down as a prop, because the thing it opens is this
   * component's own state and nothing above it needs to know the drawer exists. The chrome holds
   * the one listener; what a key *means* stays where the state is.
   *
   * It seeds on `q` when that is still free, because `/` means "search the text" in every tool
   * this borrows from. With `q` already set it opens on whatever is next, and with every filter set
   * it does nothing at all — which is the honest answer: the trigger button is gone too.
   */
  useCommand("query.focus", () => {
    if (draft) return;
    const key = unset.includes("q") ? "q" : unset[0];
    if (key) setDraft({ key, value: seedFor(key) });
  });

  const commit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    const value = draft.value.trim();
    // Belt and braces with the `pattern` on the free-text control. `required` alone only rejects
    // the empty string, so `"   "` used to reach here, trim to nothing, and return — leaving the
    // drawer open with no message, which reads as the button being broken.
    if (!value) return;
    onSetValue(draft.key, value);
    setDraft(null);
  };

  return (
    <div
      className="flex flex-col gap-1.5 border-b border-ink-800 bg-ink-900 px-2.5 py-1.5"
      data-testid="query-bar"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span
          id={labelId}
          className="text-kicker tracking-kicker text-slate-500 uppercase"
        >
          {LOGS_TEXT.filtersLabel}
        </span>

        <ul
          ref={listRef}
          aria-labelledby={labelId}
          data-testid="filter-list"
          className="flex flex-wrap items-center gap-1.5"
        >
          {LOG_FILTER_KEYS.map((key) => {
            const value = state.values[key];
            if (!value) return null;

            // `data-filter` is the key, not the chip's text: the value half is whatever was typed.
            return (
              <li
                key={key}
                data-testid="filter-chip"
                data-filter={key}
              >
                <FilterChip
                  name={LOGS_TEXT.filterNames[key]}
                  value={displayValue(key, value)}
                  active={isFilterActive(state, key)}
                  onToggle={() => onToggle(key)}
                  onRemove={() => onClear(key)}
                />
              </li>
            );
          })}
        </ul>

        {/*
         * The trigger is *replaced* by the drawer rather than sitting above it as a disclosure. Two
         * controls reading "add filter" in the same bar — one to open, one to commit — is a pair a
         * screen reader cannot tell apart, and the copy offers only the one word for both.
         */}
        {/* Opening is a pointer action, so closing has to be one too — see `Drawer`'s cancel. */}
        {!draft && unset.length > 0 && (
          <Button
            type="button"
            ref={triggerRef}
            variant="outline"
            onClick={() => setDraft({ key: unset[0], value: seedFor(unset[0]) })}
            data-testid="add-filter"
            className="h-6 px-2"
          >
            + {LOGS_TEXT.addFilter}
          </Button>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* Not inside `unset.length > 0` like the filter trigger above: the field this opens
              takes no side, so there is no state where it has nothing left to add. */}
          {!jumpOpen && (
            <Button
              type="button"
              ref={jumpTriggerRef}
              variant="outline"
              onClick={() => setJumpOpen(true)}
              data-testid="jump-to-time"
              className="h-6 px-2"
            >
              {LOGS_TEXT.jumpToTime}
            </Button>
          )}

          {pinned && (
            <>
              <Badge
                variant="outline"
                className={cn(TONE_BADGE, TONE_CHIP[TONE.info])}
                data-testid="pinned-badge"
              >
                {LOGS_TEXT.pinnedWindow}
              </Badge>
              {/*
               * Without this, clicking a histogram bucket is a one-way door: the range buttons go on
               * writing `range` while an explicit `from`/`to` outranks them, so they look broken.
               */}
              <Button
                type="button"
                variant="outline"
                onClick={onUnpinWindow}
                data-testid="unpin"
                className="h-6 px-2"
              >
                {LOGS_TEXT.unpinWindow}
              </Button>
            </>
          )}

          {/*
           * The one number that makes a query degrading over weeks visible while it is still cheap
           * to fix. Rendered only when a query has actually reported one — a `q 0ms` before the
           * first response is a claim nobody measured.
           */}
          {tookMs !== null && (
            <span
              data-testid="query-took"
              className="text-kicker tracking-control text-slate-500"
            >
              q {formatDuration(tookMs)}
            </span>
          )}

          {/* A toggle with a stable name and `aria-pressed`, like LIVE beside it: the panel it opens is
              a state of the view, and the name should not rewrite itself to say which. */}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onToggleIpGroups}
                  aria-pressed={ipGroupsOpen}
                  data-testid="ip-groups-toggle"
                  className={cn(
                    "h-6 px-2 transition-[color,border-color,filter,background-color] duration-150 ease-out",
                    ipGroupsOpen && "border-cyan-500 text-cyan-400 hover:text-cyan-400",
                  )}
                >
                  {LOGS_TEXT.ipGroups}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{LOGS_TEXT.ipGroupsHint}</TooltipContent>
          </Tooltip>

          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            data-testid="refresh"
            className="h-6 px-2"
          >
            {LOGS_TEXT.refresh}
          </Button>

          <LiveToggle
            live={live}
            onToggle={onToggleLive}
          />

          {/*
           * No `⌘L fullscreen`, which the mockup draws here. The shortcut layer is IKN-22 and a
           * control that is present but inert is the one thing this project refuses: what it cannot
           * answer is absent, not greyed out. It joins this cluster when the binding exists.
           */}
        </div>
      </div>

      {draft && (
        <Drawer
          draft={draft}
          keyOptions={keyOptions}
          services={services}
          onChange={setDraft}
          onSeed={seedFor}
          onSubmit={commit}
          onCancel={() => setDraft(null)}
          returnFocusTo={triggerRef}
          fallbackFocusTo={listRef}
        />
      )}

      {jumpOpen && (
        <TimeJumpDrawer
          tz={tz}
          onSubmit={(at) => {
            onJumpToTime(at);
            setJumpOpen(false);
          }}
          onCancel={() => setJumpOpen(false)}
          returnFocusTo={jumpTriggerRef}
        />
      )}
    </div>
  );
};

/**
 * A filter as a token, with a toggle **and** a remove.
 *
 * Not `ui/Chip`, and this is the one substitution worth explaining. The primitive has a single
 * control and draws it as `×`, meaning *remove*; here `×` is the **toggle** — off, not gone — so
 * reusing it would give one glyph two meanings inside the same bar, and the second control would
 * still have nowhere to live. Everything else is the primitive: its shape, its tokens, its
 * dim-key/bright-value split, so a chip here and a chip on a card are the same object. If anything
 * else ever needs the two-control form, it moves into `ui/Chip` and this disappears.
 *
 * Off is drawn with `opacity-60`, the same way the rail dims a paused service, and it **keeps its
 * value** — "see it without the service filter", then back, without retyping. That is the whole
 * design (IKN-12 §1) and the reason `@lib/logQuery` models "off" as a separate `off=` list instead
 * of clearing the parameter.
 *
 * Remove says `rm` rather than a second symbol: `×` and `+` are spent on the toggle, and a third
 * glyph at 10px would be a guess for the reader — in a terminal window the word is the shortest
 * unambiguous thing available. Both controls carry a real name, because a bare glyph is not one.
 */
const FilterChip = ({
  name,
  value,
  active,
  onToggle,
  onRemove,
}: {
  name: string;
  value: string;
  active: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-chip border border-ink-700 bg-ink-950 px-1.5 py-0.5 text-row transition-opacity duration-150 ease-out",
      !active && "opacity-60",
    )}
  >
    <span className="text-slate-500">{name}:</span>
    <span className="text-slate-100">{value}</span>
    {/*
     * The names carry `name:value`, not just the verb. Six chips otherwise produce twelve buttons
     * with two names between them, and `aria-label` suppresses the very text beside it that would
     * have told them apart. The toggle's name stays *stable* across states — `aria-pressed` is
     * what changes — because a name that rewrites itself reads as two different controls.
     */}
    {/* The glyph and the bubble both flip with `active`; the name below does not. */}
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={active}
            aria-label={`${name}:${value}`}
            data-testid="filter-toggle"
            className="ml-0.5 px-0.5 leading-none text-slate-500 transition-colors duration-150 ease-out hover:text-slate-100"
          >
            {active ? "×" : "+"}
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{active ? LOGS_TEXT.filterOn : LOGS_TEXT.filterOff}</TooltipContent>
    </Tooltip>
    {/* ⚠️ One glyph from the toggle, and this one drops the filter. Its own name, never a fuzzy match. */}
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <button
            type="button"
            onClick={onRemove}
            aria-label={`${LOGS_TEXT.removeFilter} — ${name}:${value}`}
            data-testid="filter-remove"
            className="px-0.5 text-kicker leading-none text-slate-500 transition-colors duration-150 ease-out hover:text-slate-100"
          >
            rm
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{LOGS_TEXT.removeFilter}</TooltipContent>
    </Tooltip>
  </span>
);

/**
 * The compose drawer — a row, not a modal.
 *
 * A modal to add `status:500` would be four keystrokes of ceremony around one, and it would cover
 * the very rows the filter is being aimed at. It sits under the chip row rather than inside it so
 * that opening it grows the bar by a line instead of shuffling the chips and the live toggle
 * sideways.
 *
 * Focus is handed to the key select on open and back to whatever opened it on close, because the
 * chassis is keyboard-first (§U5) and a drawer that dumps focus on `<body>` when it closes sends
 * the next Tab to the top of the document. The fallback matters at the far edge: with all six
 * filters set there is nothing left to add, so the trigger is gone by the time focus comes back and
 * the chip list takes it instead.
 */
const Drawer = ({
  draft,
  keyOptions,
  services,
  onChange,
  onSeed,
  onSubmit,
  onCancel,
  returnFocusTo,
  fallbackFocusTo,
}: {
  draft: Draft;
  keyOptions: LogFilterKey[];
  services: string[];
  onChange: (draft: Draft) => void;
  onSeed: (key: LogFilterKey) => string;
  onSubmit: (event: React.SubmitEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
  fallbackFocusTo: React.RefObject<HTMLUListElement | null>;
}) => {
  const keyRef = useRef<HTMLButtonElement>(null);
  const keyId = useId();
  const valueId = useId();

  useEffect(() => {
    keyRef.current?.focus();

    return () => {
      const fallback = fallbackFocusTo.current?.querySelector<HTMLButtonElement>("button");
      (returnFocusTo.current ?? fallback)?.focus();
    };
  }, [returnFocusTo, fallbackFocusTo]);

  const closedSet = draft.key === "service" || draft.key === "level";

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        // Escape abandons the draft, and stops there: a log row is expanded and a trace modal is
        // open above this view, and both close on Escape too. Whichever is innermost wins.
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onCancel();
      }}
      data-testid="filter-drawer"
      className="flex flex-wrap items-end gap-2 rounded-control border border-ink-800 bg-ink-950 px-2 py-1.5"
    >
      {/* The test ids name the controls themselves — the trigger a script opens and the `<input>`
          it types into. */}
      <div className="flex w-28 flex-col gap-1">
        <Label
          htmlFor={keyId}
          className={DRAWER_LABEL}
        >
          {LOGS_TEXT.addFilter}
        </Label>
        <Select
          value={draft.key}
          onValueChange={(next) => {
            const key = next as LogFilterKey;
            onChange({ key, value: onSeed(key) });
          }}
        >
          <SelectTrigger
            ref={keyRef}
            id={keyId}
            size="sm"
            className={DRAWER_CONTROL}
            data-testid="filter-drawer-key"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-ink-800">
            {keyOptions.map((key) => (
              <SelectItem
                key={key}
                value={key}
              >
                {LOGS_TEXT.filterNames[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex w-46 flex-col gap-1">
        <Label
          htmlFor={valueId}
          className={DRAWER_LABEL}
        >
          {LOGS_TEXT.filterNames[draft.key]}
        </Label>
        {closedSet ? (
          <Select
            value={draft.value}
            onValueChange={(value) => onChange({ key: draft.key, value })}
          >
            <SelectTrigger
              id={valueId}
              size="sm"
              className={DRAWER_CONTROL}
              data-testid="filter-drawer-value"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-ink-800">
              {(draft.key === "service"
                ? services.map((service) => ({ value: service, label: service }))
                : FILTERABLE_LEVELS.map((level) => ({ value: level, label: levelLabel(level) }))
              ).map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          // Same name as the closed-set select above: one of the two renders, and both are the value.
          <Input
            id={valueId}
            value={draft.value}
            onChange={(event) => onChange({ key: draft.key, value: event.target.value })}
            data-testid="filter-drawer-value"
            required
            // `required` alone accepts `"   "`. This makes the browser demand a non-space character,
            // so the refusal comes with its own message instead of a submit that quietly does nothing.
            // A JSX string attribute is not a JS string literal — it does no escape processing, so
            // this is one backslash, not two, and reads as "contains a non-space character".
            pattern=".*\S.*"
            autoComplete="off"
            spellCheck={false}
            className={DRAWER_CONTROL}
          />
        )}
      </div>

      <Button
        type="submit"
        variant="outline"
        data-testid="filter-drawer-submit"
        className="h-7 px-2"
      >
        {LOGS_TEXT.addFilter}
      </Button>

      {/*
       * Escape is not enough on its own. The drawer *replaces* the trigger that opened it, so
       * without this a pointer user who opens it by accident has no way back and the bar just
       * stays a row taller. `type="button"` so it cannot submit the form it sits in.
       */}
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        data-testid="filter-drawer-close"
        className="h-7 px-2"
      >
        {LOGS_TEXT.close}
      </Button>
    </form>
  );
};

/**
 * The jump-to-time drawer — a row, next to the filter drawer's, for the same reason.
 *
 * A `datetime-local` field rather than a bare `HH:mm`, because "10:00" is ambiguous the moment the
 * range spans more than a day (§4's default is a week) and a picker that also carries the date
 * removes the guess entirely. It opens on now, in the zone already in force, so the common case —
 * nudge the minutes back a bit — is an edit rather than a retype.
 *
 * Submitting pins the window exactly as a histogram bucket does (`onJumpToTime` → `setWindow`), so
 * the same badge and `unpinWindow` control govern both: the reader is never looking at two
 * different kinds of "pinned" with two different ways out.
 */
const TimeJumpDrawer = ({
  tz,
  onSubmit,
  onCancel,
  returnFocusTo,
}: {
  tz: string;
  onSubmit: (at: Date) => void;
  onCancel: () => void;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const jumpId = useId();
  const [value, setValue] = useState(() => defaultZonedInput(tz));

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      returnFocusTo.current?.focus();
    };
  }, [returnFocusTo]);

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const at = parseZonedInstant(value, tz);
    if (at) onSubmit(at);
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onCancel();
      }}
      data-testid="jump-drawer"
      className="flex flex-wrap items-end gap-2 rounded-control border border-ink-800 bg-ink-950 px-2 py-1.5"
    >
      <div className="flex w-52 flex-col gap-1">
        <Label
          htmlFor={jumpId}
          className={DRAWER_LABEL}
        >
          {LOGS_TEXT.jumpToTime}
        </Label>
        <Input
          ref={inputRef}
          id={jumpId}
          type="datetime-local"
          step={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          data-testid="jump-input"
          required
          className={DRAWER_CONTROL}
        />
      </div>

      <Button
        type="submit"
        variant="outline"
        data-testid="jump-submit"
        className="h-7 px-2"
      >
        {LOGS_TEXT.go}
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        data-testid="jump-close"
        className="h-7 px-2"
      >
        {LOGS_TEXT.close}
      </Button>
    </form>
  );
};

/**
 * `● LIVE` / `❙❙ PAUSED`.
 *
 * A toggle button with a stable name and `aria-pressed`, rather than a label that rewrites itself:
 * the state is what a reader needs, and "pressed" carries it once instead of the name meaning two
 * different things at two different times.
 *
 * The dot is decoration here, not a labelled `role="img"` pastille like the issue rows' — inside a
 * button its label would be glued onto the button's own name. The button
 * says LIVE in words already, which is also the answer for anyone who cannot separate the hues.
 *
 * `animate-pulse-live` is the house's one liveness animation and it is what distinguishes a page
 * that is receiving from a page that has frozen; `prefers-reduced-motion` stills it globally
 * (`styles/animations.css`), and the word beside it keeps saying the same thing.
 *
 * The hint is `liveHint` in both states on purpose. `pausedHint` describes the list holding new
 * lines because you scrolled away — that is the stream's state, not this toggle's, and putting it
 * here would claim a reason that is often untrue.
 */
const LiveToggle = ({ live, onToggle }: { live: boolean; onToggle: () => void }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="inline-flex">
        <Button
          type="button"
          variant="outline"
          onClick={onToggle}
          aria-pressed={live}
          /* The text reads LIVE or PAUSED by state; `aria-pressed` says which, this says where. */
          data-testid="live-toggle"
          /* The four properties written out rather than `transition-colors`: `Button` already sets
         `transition-[filter,background-color,color]`, and tailwind-merge keeps only the last transition
         utility — a bare `transition-colors` here would silently delete the hover brightness. */
          className={cn(
            "h-6 gap-1.5 px-2 transition-[color,border-color,filter,background-color] duration-150 ease-out",
            live && "border-cyan-500 text-cyan-400 hover:text-cyan-400",
          )}
        >
          {live ? (
            <span
              aria-hidden
              className="size-1.5 shrink-0 animate-pulse-live rounded-full bg-cyan-500"
            />
          ) : (
            <span aria-hidden>❙❙</span>
          )}
          {live ? LOGS_TEXT.live : LOGS_TEXT.paused}
        </Button>
      </span>
    </TooltipTrigger>
    <TooltipContent>{LOGS_TEXT.liveHint}</TooltipContent>
  </Tooltip>
);
