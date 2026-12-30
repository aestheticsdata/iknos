import { Prisma } from "@generated/prisma/client";
import { SELF_METRIC } from "@kafka/metrics-text";
import {
  CHAIN_BROKEN_FOR_MS,
  CHAIN_CHECK_AGE_SECONDS,
  CHAIN_UNCHECKED_FOR_MS,
  CHAIN_UNLINKED_FOR_MS,
  CLEARING_DIFFERENCES_FOR_MS,
  CLEARING_WAITING_TRANSFERS_FOR_MS,
  GAUGE_FRESH_MS,
  KAFKA_DEAD_LETTERS_FOR_MS,
  KAFKA_WRITER_LAG_FOR_MS,
  KAFKA_WRITER_LAG_MESSAGES,
  MESSAGES_SET_ASIDE_FOR_MS,
  OUTBOX_LAG_FOR_MS,
  OUTBOX_LAG_SECONDS,
  READER_LAG_FOR_MS,
  TRIAL_BALANCE_FOR_MS,
} from "../thresholds";

import type { Observation, Rule, RuleContext } from "../rule";

/**
 * Rules over a business gauge an app publishes on its own `/metrics` (Concordis's CCD-43).
 *
 * The other metric rules read the HTTP histogram every scraped service has. These read **one named
 * gauge**, so they apply only to the services that emit it: any other service has no sample of
 * that name and answers `null` — no opinion, never a resolution — exactly like a scrape outage.
 * No per-service switch is needed, and the next app that publishes the same gauge is covered.
 *
 * The reading is the newest sample of the gauge within `GAUGE_FRESH_MS`. A gauge is a level, not
 * a counter: nothing to difference, nothing to rate.
 */

type GaugeReading = { service: string; value: number };

/**
 * The newest value of a gauge per service, inside the freshness window. Several names when applications publish the same
 * figure under their own: a service has one of them. A gauge with labels has several
 * series for one service: the highest one counts, so that a sound series never hides a broken one.
 *
 * Named services first, so the read rides `(service, name, labels_hash, ts)` instead of scanning
 * every service's samples for a name only one of them writes.
 */
async function latestGauge(ctx: RuleContext, names: string[], services: string[]): Promise<Map<string, number>> {
  if (services.length === 0) return new Map();
  const since = new Date(ctx.now - GAUGE_FRESH_MS);

  const rows = await ctx.prisma.$queryRaw<GaugeReading[]>`
    SELECT service, MAX(value) AS value
      FROM (
        SELECT service, value,
               ROW_NUMBER() OVER (PARTITION BY service, name, labels_hash ORDER BY ts DESC) AS rn
          FROM metric_sample
         WHERE service IN (${Prisma.join(services)})
           AND name IN (${Prisma.join(names)})
           AND ts >= ${since}
      ) newest
     WHERE rn = 1
     GROUP BY service`;

  return new Map(rows.map((row) => [row.service, Number(row.value)]));
}

/** One observation per scraped target; `breach` decides on a reading that exists. */
async function observeGauge(
  ctx: RuleContext,
  name: string | string[],
  breach: (value: number) => boolean,
): Promise<Observation[]> {
  const scraped = ctx.targets.filter((target) => target.hasMetrics);
  const readings = await latestGauge(
    ctx,
    [name].flat(),
    scraped.map((target) => target.name),
  );

  return scraped.map((target): Observation => {
    const value = readings.get(target.name);
    if (value === undefined) return { service: target.name, value: null, breached: false };
    return { service: target.name, value, breached: breach(value) };
  });
}

export const TRIAL_BALANCE_GAUGE = "concordis_trial_balance_difference_minor";
export const OUTBOX_LAG_GAUGE = "concordis_outbox_lag_seconds";
export const CARTWELL_OUTBOX_LAG_GAUGE = "cartwell_outbox_lag_seconds";
export const TRADEWELL_OUTBOX_LAG_GAUGE = "tradewell_outbox_lag_seconds";
export const EVENSUM_OUTBOX_LAG_GAUGE = "evensum_outbox_lag_seconds";
export const TRADEWELL_TRIAL_BALANCE_GAUGE = "tradewell_ledger_trial_balance_difference_cents";
export const MESSAGES_SET_ASIDE_GAUGE = "cartwell_messages_set_aside";
export const EVENSUM_MESSAGES_SET_ASIDE_GAUGE = "evensum_messages_set_aside";

/**
 * A double-entry ledger whose debits and credits no longer sum to the same amount.
 *
 * **Any difference, either sign.** The gauge is Σ debit − Σ credit in cents, computed over
 * committed postings, and a balanced posting is written in one transaction: there is no window in
 * which a correct ledger reads non-zero. Critical, because every other figure the app shows is
 * derived from a ledger that is now wrong.
 */
export const trialBalance: Rule = {
  key: "trial_balance",
  severity: "critical",
  title: "Trial balance not zero",
  expr: "trial_balance_difference != 0",
  forMs: TRIAL_BALANCE_FOR_MS,
  threshold: 0,
  // Cents, which no unit here spells; the expression names the gauge, and the gauge says cents.
  unit: null,
  evaluate: (ctx) => observeGauge(ctx, [TRIAL_BALANCE_GAUGE, TRADEWELL_TRIAL_BALANCE_GAUGE], (value) => value !== 0),
};

/**
 * Messages waiting too long in a transactional outbox: the relay to the bank has stopped.
 *
 * The demo lets a visitor take the bank down on purpose, and the outbox is what makes that safe —
 * messages wait and go once the bank is back. So the threshold is well past any fault a visitor
 * plays with, and the `for` waits again on top of it.
 */
export const outboxLag: Rule = {
  key: "outbox_lag",
  severity: "warning",
  title: "Outbox lag above threshold",
  expr: `outbox_lag > ${OUTBOX_LAG_SECONDS}s`,
  forMs: OUTBOX_LAG_FOR_MS,
  threshold: OUTBOX_LAG_SECONDS,
  // Seconds, which no unit here spells; the expression carries the `s`.
  unit: null,
  evaluate: (ctx) =>
    observeGauge(
      ctx,
      [OUTBOX_LAG_GAUGE, CARTWELL_OUTBOX_LAG_GAUGE, TRADEWELL_OUTBOX_LAG_GAUGE, EVENSUM_OUTBOX_LAG_GAUGE],
      (value) => value > OUTBOX_LAG_SECONDS,
    ),
};

/**
 * A service of Cartwell gave up on an event or a job (CAR-30): it waits in a dead-letter topic or queue, and what it
 * should have done did not happen. The gauge counts the last 24 hours, so the alert closes by itself a day later.
 */
export const messagesSetAside: Rule = {
  key: "messages_set_aside",
  severity: "warning",
  title: "Messages set aside",
  expr: "messages_set_aside > 0",
  forMs: MESSAGES_SET_ASIDE_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) =>
    observeGauge(ctx, [MESSAGES_SET_ASIDE_GAUGE, EVENSUM_MESSAGES_SET_ASIDE_GAUGE], (value) => value > 0),
};

export const EVENSUM_READER_LAG_GAUGE = "evensum_reader_lag_messages";

/**
 * A reader of Evensum has events waiting in Kafka and does not get through them (EVS-10). Each service asks Kafka for the
 * figure, so it grows while the reader is stuck. With Kafka down there is no figure: the outbox's lag tells that one.
 */
export const readerLag: Rule = {
  key: "reader_lag",
  severity: "warning",
  title: "Kafka reader behind",
  expr: "reader_lag_messages > 0",
  forMs: READER_LAG_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, EVENSUM_READER_LAG_GAUGE, (value) => value > 0),
};

export const CHAIN_FINDINGS_GAUGE = "concordis_chain_findings";
export const CHAIN_CHECK_AGE_GAUGE = "concordis_chain_check_age_seconds";
export const CHAIN_WAITING_GAUGE = "concordis_chain_waiting_records";

/** The ledger of Tradewell (GLD-14) checks its chains the same way, every ten minutes too. */
export const TRADEWELL_CHAIN_FINDINGS_GAUGE = "tradewell_ledger_chain_findings";
export const TRADEWELL_CHAIN_CHECK_AGE_GAUGE = "tradewell_ledger_chain_check_age_seconds";
export const TRADEWELL_CHAIN_WAITING_GAUGE = "tradewell_ledger_chain_waiting_records";

/**
 * The history of a ledger no longer matches its fingerprints (PNW-25): somebody changed, removed or
 * added a record behind the application's back. Critical: nothing in the application does that.
 */
export const chainBroken: Rule = {
  key: "chain_broken",
  severity: "critical",
  title: "Ledger history changed",
  expr: "chain_findings > 0",
  forMs: CHAIN_BROKEN_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, [CHAIN_FINDINGS_GAUGE, TRADEWELL_CHAIN_FINDINGS_GAUGE], (value) => value > 0),
};

/** The chains are no longer checked, so `chain_broken` would stay quiet whatever happened. */
export const chainUnchecked: Rule = {
  key: "chain_unchecked",
  severity: "warning",
  title: "Ledger history no longer checked",
  expr: `chain_check_age > ${CHAIN_CHECK_AGE_SECONDS}s`,
  forMs: CHAIN_UNCHECKED_FOR_MS,
  threshold: CHAIN_CHECK_AGE_SECONDS,
  // Seconds, which no unit here spells; the expression carries the `s`.
  unit: null,
  evaluate: (ctx) =>
    observeGauge(
      ctx,
      [CHAIN_CHECK_AGE_GAUGE, TRADEWELL_CHAIN_CHECK_AGE_GAUGE],
      (value) => value > CHAIN_CHECK_AGE_SECONDS,
    ),
};

/** Records that no fingerprint covers yet: until they are linked, a change to them does not show. */
export const chainUnlinked: Rule = {
  key: "chain_unlinked",
  severity: "warning",
  title: "Ledger records not fingerprinted",
  expr: "chain_waiting_records > 0",
  forMs: CHAIN_UNLINKED_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, [CHAIN_WAITING_GAUGE, TRADEWELL_CHAIN_WAITING_GAUGE], (value) => value > 0),
};

export const CLEARING_DIFFERENCES_GAUGE = "tradewell_clearing_differences";
export const CLEARING_WAITING_TRANSFERS_GAUGE = "tradewell_clearing_waiting_transfers";

/**
 * A cycle in which the clearing house, the central bank and the books of Tradewell do not agree (GLD-14). Critical:
 * nothing of it is in the ledger, and every later cycle waits behind it, so no money comes in any more. Tradewell's log
 * names the cycle and what differs. It closes by itself once they agree.
 */
export const clearingDifferences: Rule = {
  key: "clearing_differences",
  severity: "critical",
  title: "Clearing cycle does not agree",
  expr: "clearing_differences > 0",
  forMs: CLEARING_DIFFERENCES_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, CLEARING_DIFFERENCES_GAUGE, (value) => value > 0),
};

/**
 * Money that came for an account that is closed or that Tradewell does not have (GLD-14). A warning: it is safe in the
 * ledger's `to_credit` and holds nothing else back, but only a person can decide where it goes.
 */
export const clearingWaitingTransfers: Rule = {
  key: "clearing_waiting_transfers",
  severity: "warning",
  title: "Transfers that no account could be credited with",
  expr: "clearing_waiting_transfers > 0",
  forMs: CLEARING_WAITING_TRANSFERS_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, CLEARING_WAITING_TRANSFERS_GAUGE, (value) => value > 0),
};

/**
 * The writer consumer behind the topic for minutes (IKN-117): MySQL down, or the consumer stuck.
 *
 * Read from Iknos's own `/metrics`, where the figure comes from the broker rather than from the
 * writer — so it climbs during the very outage it is about, which the writer's own lag cannot do
 * (see `ingest_lag` in `index.ts`). Lines are not lost meanwhile: they wait in the topic.
 */
export const kafkaWriterLag: Rule = {
  key: "kafka_writer_lag",
  severity: "warning",
  title: "Kafka writer lag above threshold",
  expr: `${SELF_METRIC.writerLag} > ${KAFKA_WRITER_LAG_MESSAGES}`,
  forMs: KAFKA_WRITER_LAG_FOR_MS,
  threshold: KAFKA_WRITER_LAG_MESSAGES,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, SELF_METRIC.writerLag, (value) => value > KAFKA_WRITER_LAG_MESSAGES),
};

/**
 * Anything in the dead-letter topic: a record the writer could not decode, key or store. It resolves
 * once the topic's 72 h retention has let it go, or once someone has replayed and deleted it.
 */
export const kafkaDeadLetters: Rule = {
  key: "kafka_dead_letters",
  severity: "warning",
  title: "Records in the Kafka dead-letter topic",
  expr: `${SELF_METRIC.deadLetters} > 0`,
  forMs: KAFKA_DEAD_LETTERS_FOR_MS,
  threshold: 0,
  unit: "count",
  evaluate: (ctx) => observeGauge(ctx, SELF_METRIC.deadLetters, (value) => value > 0),
};
