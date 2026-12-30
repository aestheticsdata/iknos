import { HOST_LEVEL, type HostLevel } from "@contracts/host";

/**
 * Every number the rules test against, in one file (IKN-10).
 *
 * **Consts, not configuration** — spec D3, and it reverses what the ticket asked for. The ticket
 * predates the convention: every threshold in this product is an exported const with a colocated
 * spec (`STALE_AFTER_MS`, `LOOP_LAG_FULL_MS`, the issue recency tiers), and each env knob is a
 * five-file edit by written contract. What the ticket actually wanted — that the UI never
 * redeclares a threshold — is answered by storing the threshold **on the alert row**, which is
 * the only shape that works at all given the front is a separate pnpm root and cannot import from
 * here.
 *
 * Several of these were chosen against measurements from ks-b rather than picked. Where that is
 * true the comment says what was measured, because the next person to change one deserves to know
 * what the old value was answering.
 */

/* ── health_down ────────────────────────────────────────────────────────────────────────────── */

/** Probes land every 30 s, so two failures is a minute of being down. */
export const HEALTH_FAILURES = 2;

/**
 * The window those two failures must fall inside.
 *
 * **A window, not `ORDER BY ts DESC LIMIT 2`.** The engine runs every 60 s and probes land every
 * 30 s, so a pass that runs slightly late would step straight over a pair with the `LIMIT` form
 * and never see the outage at all. 90 s is the same span `STALE_AFTER_MS` was sized against.
 */
export const HEALTH_WINDOW_MS = 90_000;

/* ── process_restart ────────────────────────────────────────────────────────────────────────── */

/** Long enough that a restart is still news on the next pass, short enough to be one incident. */
export const RESTART_WINDOW_MS = 10 * 60_000;

/* ── no_logs ────────────────────────────────────────────────────────────────────────────────── */

/**
 * The three constants below are why this rule is not the one the ticket describes.
 *
 * IKN-10 asks for "no line from a service in 15 minutes". Measured against ks-b, that fires for
 * most of the fleet every night: of nineteen enabled services, eight logged nothing at all in
 * twenty-four hours, and of the eleven that did, the *worst gap* was 19 h for `iknos-front` and
 * 10 h for the three busiest — `worldweathr-api` averages a line every 17 s and still goes quiet
 * for ten hours overnight. A threshold above those gaps would be a day wide and worth nothing.
 *
 * So the predicate is not "quiet" but **"was busy, then stopped"**: a service that logged at
 * least `BUSY_MIN_LINES` in the hour before last, and nothing since. A service that is merely
 * idle never satisfies the first half, and a service that dies mid-traffic satisfies both within
 * one pass. That is the failure anybody wanted an alert for.
 */
export const SILENCE_AFTER_MS = 15 * 60_000;

/** How far back "was it busy" looks, ending where the silence window begins. */
export const BUSY_WINDOW_MS = 60 * 60_000;

/** A line a minute across that hour. Below this, silence is not evidence of anything. */
export const BUSY_MIN_LINES = 60;

/**
 * How long an open `no_logs` alert waits for its service to come back before it closes anyway
 * (IKN-81).
 *
 * Longer than any gap measured above — 19 h for `iknos-front`, 10 h overnight for the busiest — so
 * a night's quiet never closes one. A whole day of nothing means the silence is old news: whoever
 * reads the alerts page has seen it, and an alert that would otherwise fire for weeks stops being
 * read at all.
 */
export const SILENCE_GIVE_UP_MS = 24 * 60 * 60_000;

/* ── disk_space ─────────────────────────────────────────────────────────────────────────────── */

/**
 * The pair the machine panel (IKN-25) colours by.
 *
 * IKN-10 says these must be "the same source" as the panel's colours. The source is this file:
 * the host routes import `diskLevel` below and send the numbers to the front with every reading,
 * so neither the panel nor the badge restates them.
 */
export const DISK_WARN_PCT = 85;
export const DISK_CRITICAL_PCT = 95;

/**
 * Which side of those two lines a disk reading sits on — the comparison itself, shared.
 *
 * Sharing the numbers was not enough: the rule tests `>` and a panel testing `>=` would be green
 * at exactly 85.0 % for the five minutes the rule is already pending. So the panel imports the
 * comparison, not just the constants, and the two cannot disagree at the boundary.
 */
export function diskLevel(pct: number): HostLevel {
  if (pct > DISK_CRITICAL_PCT) return HOST_LEVEL.critical;
  if (pct > DISK_WARN_PCT) return HOST_LEVEL.warning;
  return HOST_LEVEL.ok;
}

/**
 * How old the newest `host_sample` row may be and still count as the machine's current state.
 *
 * The sampler writes every 30 s; ten minutes is twenty missed readings, past which "the newest
 * row" describes a sampler that has stopped, not a machine. The disk rule and the panel read the
 * same window, so the badge cannot go grey while the rule still believes a reading.
 */
export const HOST_SAMPLE_FRESH_MS = 10 * 60_000;

/** A five-minute `for`. Disk crossing a line and coming back is a log rotation, not an incident. */
export const DISK_FOR_MS = 5 * 60_000;

/* ── memory_usage ───────────────────────────────────────────────────────────────────────────── */

/**
 * On a 31 GB server, 75 % leaves about 8 GB available (two CI jobs), and 90 % about 3 GB (one, barely).
 * The panel colours its memory gauge by `memoryLevel`, so it and the rule cannot disagree.
 */
export const MEMORY_WARN_PCT = 75;
export const MEMORY_CRITICAL_PCT = 90;

export function memoryLevel(pct: number): HostLevel {
  if (pct > MEMORY_CRITICAL_PCT) return HOST_LEVEL.critical;
  if (pct > MEMORY_WARN_PCT) return HOST_LEVEL.warning;
  return HOST_LEVEL.ok;
}

/** Longer than a build's peak: a line crossed for a minute is a CI job, not a shortage. */
export const MEMORY_FOR_MS = 5 * 60_000;

/* ── error_rate / latency_p95 ───────────────────────────────────────────────────────────────── */

/** The range both metric rules ask `SignalsService` for. */
export const METRIC_WINDOW_MS = 10 * 60_000;

/**
 * `errorRate.value` is a **percent on 0–100**, so this is 5 and not 0.05. Reading it as a fraction
 * makes the rule fire on every service that has ever served a 500.
 */
export const ERROR_RATE_PCT = 5;

/** `p95.value` is **milliseconds**. One second, not one. */
export const LATENCY_P95_MS = 1_000;

/** Both metric rules wait this long. A single bad minute inside a ten-minute window is weather. */
export const METRIC_FOR_MS = 5 * 60_000;

/* ── browser_errors / action_failures ───────────────────────────────────────────────────────── */

/** The window both log-content rules count over. */
export const LOG_RULE_WINDOW_MS = 10 * 60_000;

/**
 * Browser errors relayed by an app (dataset `<app>.browser`) in ten minutes before it is a spike.
 * The relaying app already sends each distinct failure once per page load, so ten is ten page
 * loads failing, not one page failing ten times.
 */
export const BROWSER_ERRORS_SPIKE = 10;

/** The dataset suffix of a browser error relayed through an app's own API (Tomos's TOM-72). */
export const BROWSER_DATASET_SUFFIX = ".browser";

/** One failed business action is already an incident: signing a report is not weather. */
export const ACTION_FAILURES_MIN = 1;

/* ── trial_balance / outbox_lag ─────────────────────────────────────────────────────────────── */

/**
 * How old the newest sample of a business gauge may be and still count as its current level. Four
 * missed scrapes at the default 30 s; past that the gauge describes a scraper that has stopped.
 */
export const GAUGE_FRESH_MS = 2 * 60_000;

/** Two scrapes: a non-zero trial balance is never weather, but one reading is not yet a pattern. */
export const TRIAL_BALANCE_FOR_MS = 60_000;

/**
 * Fifteen minutes with a message unsent. Concordis's demo lets a visitor take its bank down, and
 * the outbox holds messages until it is back — a fault played with is minutes, not a quarter-hour.
 */
export const OUTBOX_LAG_SECONDS = 15 * 60;

/** And it must hold five minutes more, like the other metric rules. */
export const OUTBOX_LAG_FOR_MS = 5 * 60_000;

/* ── messages_set_aside (CAR-30) ─────────────────────────────────────────────────────────────── */

/** At once: the gauge counts what was given up for good, so waiting would only delay the news. */
export const MESSAGES_SET_ASIDE_FOR_MS = 0;

/* ── reader_lag (EVS-10) ─────────────────────────────────────────────────────────────────────── */

/**
 * Longer than a reader takes to handle an event, its retries included. The threshold is zero: a clearing house has little
 * traffic, and one event that nobody reads can be a settlement that no bank is told of.
 */
export const READER_LAG_FOR_MS = 5 * 60_000;

/* ── chain_broken / chain_unchecked / chain_unlinked (PNW-25) ────────────────────────────────── */

/** Two scrapes, as for the trial balance: one reading is not yet a pattern. */
export const CHAIN_BROKEN_FOR_MS = 60_000;

/** Concordis checks its chains every ten minutes: past twenty, two checks in a row did not end. */
export const CHAIN_CHECK_AGE_SECONDS = 20 * 60;
export const CHAIN_UNCHECKED_FOR_MS = 60_000;

/** Records are linked within a second. Some at one scrape is traffic; some at every scrape for five minutes is not. */
export const CHAIN_UNLINKED_FOR_MS = 5 * 60_000;

/* ── clearing_differences / clearing_waiting_transfers (GLD-14) ──────────────────────────────── */

/** Tradewell compares a cycle again each minute: past two, it was compared again and still does not agree. */
export const CLEARING_DIFFERENCES_FOR_MS = 2 * 60_000;

/** At once: a transfer that waits is not tried again, so waiting would only delay the news. */
export const CLEARING_WAITING_TRANSFERS_FOR_MS = 0;

/* ── kafka_writer_lag / kafka_dead_letters (IKN-117) ─────────────────────────────────────────── */

/**
 * Messages the writer consumer may be behind. The fleet publishes about 80 lines a second, so this is
 * a minute or two of it: a writer catching up after a deploy is under it within seconds, a MySQL
 * that is down crosses it in a minute and keeps climbing.
 */
export const KAFKA_WRITER_LAG_MESSAGES = 5_000;

/** And it must hold five minutes, like the other metric rules: a long batch is not an outage. */
export const KAFKA_WRITER_LAG_FOR_MS = 5 * 60_000;

/** One reading: a record in the dead-letter topic is a line that is not in `log_entry`. */
export const KAFKA_DEAD_LETTERS_FOR_MS = 0;
