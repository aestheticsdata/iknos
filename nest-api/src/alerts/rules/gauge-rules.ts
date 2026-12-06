import { Prisma } from "@generated/prisma/client";
import { GAUGE_FRESH_MS, OUTBOX_LAG_FOR_MS, OUTBOX_LAG_SECONDS, TRIAL_BALANCE_FOR_MS } from "../thresholds";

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
 * The newest value of `name` per service, inside the freshness window.
 *
 * Named services first, so the read rides `(service, name, labels_hash, ts)` instead of scanning
 * every service's samples for a name only one of them writes.
 */
async function latestGauge(ctx: RuleContext, name: string, services: string[]): Promise<Map<string, number>> {
  if (services.length === 0) return new Map();
  const since = new Date(ctx.now - GAUGE_FRESH_MS);

  const rows = await ctx.prisma.$queryRaw<GaugeReading[]>`
    SELECT service, value
      FROM (
        SELECT service, value,
               ROW_NUMBER() OVER (PARTITION BY service ORDER BY ts DESC) AS rn
          FROM metric_sample
         WHERE service IN (${Prisma.join(services)})
           AND name = ${name}
           AND ts >= ${since}
      ) newest
     WHERE rn = 1`;

  return new Map(rows.map((row) => [row.service, Number(row.value)]));
}

/** One observation per scraped target; `breach` decides on a reading that exists. */
async function observeGauge(
  ctx: RuleContext,
  name: string,
  breach: (value: number) => boolean,
): Promise<Observation[]> {
  const scraped = ctx.targets.filter((target) => target.hasMetrics);
  const readings = await latestGauge(
    ctx,
    name,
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
  expr: `${TRIAL_BALANCE_GAUGE} != 0`,
  forMs: TRIAL_BALANCE_FOR_MS,
  threshold: 0,
  // Cents, which no unit here spells; the expression names the gauge, and the gauge says cents.
  unit: null,
  evaluate: (ctx) => observeGauge(ctx, TRIAL_BALANCE_GAUGE, (value) => value !== 0),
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
  expr: `${OUTBOX_LAG_GAUGE} > ${OUTBOX_LAG_SECONDS}s`,
  forMs: OUTBOX_LAG_FOR_MS,
  threshold: OUTBOX_LAG_SECONDS,
  // Seconds, which no unit here spells; the expression carries the `s`.
  unit: null,
  evaluate: (ctx) => observeGauge(ctx, OUTBOX_LAG_GAUGE, (value) => value > OUTBOX_LAG_SECONDS),
};
