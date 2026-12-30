import { describe, expect, it } from "vitest";
import { reconcile } from "../reconcile";
import {
  CHAIN_CHECK_AGE_SECONDS,
  CLEARING_DIFFERENCES_FOR_MS,
  KAFKA_WRITER_LAG_MESSAGES,
  OUTBOX_LAG_SECONDS,
} from "../thresholds";
import { rulesFor } from ".";
import {
  chainBroken,
  chainUnchecked,
  chainUnlinked,
  clearingDifferences,
  clearingWaitingTransfers,
  kafkaDeadLetters,
  kafkaWriterLag,
  messagesSetAside,
  outboxLag,
  readerLag,
  trialBalance,
} from "./gauge-rules";

import type { PrismaService } from "@db/prisma.service";
import type { Rule, RuleContext, Target } from "../rule";

/**
 * The business-gauge rules (Concordis's CCD-43): a service that publishes the gauge is judged on
 * its newest reading; one that does not, or is not scraped, has no opinion and resolves nothing.
 */

const T0 = Date.UTC(2026, 11, 6, 12, 0, 0);

const ledger: Target = { name: "concordis-nest-api", pm2Name: "concordis-nest-api", hasMetrics: true, hasHealth: true };
const other: Target = { name: "pfa-nest-api", pm2Name: "pfa-nest-api", hasMetrics: true, hasHealth: true };
const unscraped: Target = { name: "concordis-bank", pm2Name: "concordis-bank", hasMetrics: false, hasHealth: true };

/** `rows` is what the newest-per-service query returns. */
async function observe(rule: Rule, rows: { service: string; value: number }[]) {
  const prisma = { $queryRaw: async () => rows } as unknown as PrismaService;
  const ctx: RuleContext = { prisma, now: T0, targets: [ledger, other, unscraped], signals: async () => null };
  return rule.evaluate(ctx);
}

describe("trial_balance", () => {
  it("is quiet at zero and has no opinion on a service without the gauge", async () => {
    expect(await observe(trialBalance, [{ service: ledger.name, value: 0 }])).toEqual([
      { service: ledger.name, value: 0, breached: false },
      { service: other.name, value: null, breached: false },
    ]);
  });

  it("breaches on any difference, in either direction", async () => {
    for (const value of [1, -250]) {
      const [observation] = await observe(trialBalance, [{ service: ledger.name, value }]);
      expect(observation).toEqual({ service: ledger.name, value, breached: true });
    }
  });

  it("waits its `for` before firing", async () => {
    const [observation] = await observe(trialBalance, [{ service: ledger.name, value: 1 }]);
    expect(reconcile(trialBalance, observation, null, T0)).toEqual({
      kind: "open",
      state: "pending",
      severity: "critical",
    });
  });

  it("leaves an open alert alone when the gauge went missing", async () => {
    const [observation] = await observe(trialBalance, []);
    const firing = { id: 1, state: "firing", pendingSince: null, severity: "critical" } as const;
    expect(reconcile(trialBalance, observation, firing, T0).kind).toBe("none");
  });
});

describe("outbox_lag", () => {
  it("tolerates a bank fault a visitor plays with", async () => {
    const [observation] = await observe(outboxLag, [{ service: ledger.name, value: 120 }]);
    expect(observation.breached).toBe(false);
  });

  it("breaches only past the threshold", async () => {
    const [at] = await observe(outboxLag, [{ service: ledger.name, value: OUTBOX_LAG_SECONDS }]);
    const [past] = await observe(outboxLag, [{ service: ledger.name, value: OUTBOX_LAG_SECONDS + 1 }]);
    expect(at.breached).toBe(false);
    expect(past.breached).toBe(true);
  });
});

describe("messages_set_aside", () => {
  it("fires on the first message given up, without waiting", async () => {
    const [none] = await observe(messagesSetAside, [{ service: ledger.name, value: 0 }]);
    const [one] = await observe(messagesSetAside, [{ service: ledger.name, value: 1 }]);
    expect(none.breached).toBe(false);
    expect(reconcile(messagesSetAside, one, null, T0)).toMatchObject({ kind: "open", state: "firing" });
  });
});

describe("the ledger's chain", () => {
  it("breaches on the first finding, and a missing gauge resolves nothing", async () => {
    const [sound] = await observe(chainBroken, [{ service: ledger.name, value: 0 }]);
    const [broken] = await observe(chainBroken, [{ service: ledger.name, value: 1 }]);
    const [silent] = await observe(chainBroken, []);
    expect(sound.breached).toBe(false);
    expect(reconcile(chainBroken, broken, null, T0)).toMatchObject({ kind: "open", severity: "critical" });
    const firing = { id: 1, state: "firing", pendingSince: null, severity: "critical" } as const;
    expect(reconcile(chainBroken, silent, firing, T0).kind).toBe("none");
  });

  it("breaches when the check has not ended for too long", async () => {
    const [at] = await observe(chainUnchecked, [{ service: ledger.name, value: CHAIN_CHECK_AGE_SECONDS }]);
    const [past] = await observe(chainUnchecked, [{ service: ledger.name, value: CHAIN_CHECK_AGE_SECONDS + 1 }]);
    expect([at.breached, past.breached]).toEqual([false, true]);
  });

  it("waits before it reports records that are not linked: at one scrape, that is traffic", async () => {
    const [waiting] = await observe(chainUnlinked, [{ service: ledger.name, value: 3 }]);
    expect(reconcile(chainUnlinked, waiting, null, T0)).toMatchObject({ kind: "open", state: "pending" });
  });
});

describe("Tradewell's clearing", () => {
  it("is evaluated in every pass", () => {
    const keys = rulesFor("ks-5-canada").map((rule) => rule.key);
    expect(keys).toEqual(expect.arrayContaining(["clearing_differences", "clearing_waiting_transfers"]));
  });

  it("is quiet at zero, and has no opinion on a service without the gauges", async () => {
    for (const rule of [clearingDifferences, clearingWaitingTransfers]) {
      expect(await observe(rule, [{ service: ledger.name, value: 0 }])).toEqual([
        { service: ledger.name, value: 0, breached: false },
        { service: other.name, value: null, breached: false },
      ]);
    }
  });

  it("lets a cycle be compared again before it calls a person", async () => {
    const [one] = await observe(clearingDifferences, [{ service: ledger.name, value: 1 }]);
    expect(reconcile(clearingDifferences, one, null, T0)).toEqual({
      kind: "open",
      state: "pending",
      severity: "critical",
    });
    // Tradewell compares each minute: the wait has to be longer than that.
    expect(CLEARING_DIFFERENCES_FOR_MS).toBeGreaterThan(60_000);
  });

  it("fires on the first transfer that cannot be credited, without waiting", async () => {
    const [one] = await observe(clearingWaitingTransfers, [{ service: ledger.name, value: 1 }]);
    expect(reconcile(clearingWaitingTransfers, one, null, T0)).toEqual({
      kind: "open",
      state: "firing",
      severity: "warning",
    });
  });
});

describe("kafka_writer_lag", () => {
  it("breaches only past the threshold, and waits its `for`", async () => {
    const [at] = await observe(kafkaWriterLag, [{ service: ledger.name, value: KAFKA_WRITER_LAG_MESSAGES }]);
    const [past] = await observe(kafkaWriterLag, [{ service: ledger.name, value: KAFKA_WRITER_LAG_MESSAGES + 1 }]);
    expect(at.breached).toBe(false);
    expect(past.breached).toBe(true);
    expect(reconcile(kafkaWriterLag, past, null, T0)).toMatchObject({ kind: "open", state: "pending" });
  });

  it("has no opinion where the gauge is absent: on direct, or a broker nobody could read", async () => {
    const [observation] = await observe(kafkaWriterLag, []);
    expect(observation).toEqual({ service: ledger.name, value: null, breached: false });
  });
});

describe("reader_lag", () => {
  it("waits five minutes on the first event that nobody reads", async () => {
    const [none] = await observe(readerLag, [{ service: ledger.name, value: 0 }]);
    const [one] = await observe(readerLag, [{ service: ledger.name, value: 1 }]);
    expect(none.breached).toBe(false);
    expect(reconcile(readerLag, one, null, T0)).toMatchObject({ kind: "open", state: "pending" });
  });
});

describe("kafka_dead_letters", () => {
  it("fires on the first record in the dead-letter topic", async () => {
    const [none] = await observe(kafkaDeadLetters, [{ service: ledger.name, value: 0 }]);
    const [one] = await observe(kafkaDeadLetters, [{ service: ledger.name, value: 1 }]);
    expect(none.breached).toBe(false);
    expect(reconcile(kafkaDeadLetters, one, null, T0)).toMatchObject({ kind: "open", state: "firing" });
  });
});

describe("the names a rule asks for", () => {
  const askedBy = async (rules: Rule[]) => {
    const asked: unknown[] = [];
    const $queryRaw = async (_text: unknown, ...values: { values?: unknown[] }[]) => {
      asked.push(...values.flatMap((value) => value.values ?? []));
      return [];
    };
    const prisma = { $queryRaw } as unknown as PrismaService;
    for (const rule of rules) {
      await rule.evaluate({ prisma, now: T0, targets: [ledger], signals: async () => null });
    }
    return asked.map(String);
  };

  it("include Tradewell's beside Concordis's", async () => {
    const asked = await askedBy([trialBalance, outboxLag, chainBroken, chainUnchecked, chainUnlinked]);
    expect(asked.filter((name) => name.startsWith("tradewell_"))).toEqual([
      "tradewell_ledger_trial_balance_difference_cents",
      "tradewell_outbox_lag_seconds",
      "tradewell_ledger_chain_findings",
      "tradewell_ledger_chain_check_age_seconds",
      "tradewell_ledger_chain_waiting_records",
    ]);
  });

  it("include Tradewell's clearing, each under its own rule", async () => {
    const asked = async (rule: Rule) => (await askedBy([rule])).filter((name) => name.startsWith("tradewell_"));
    expect(await asked(clearingDifferences)).toEqual(["tradewell_clearing_differences"]);
    expect(await asked(clearingWaitingTransfers)).toEqual(["tradewell_clearing_waiting_transfers"]);
  });

  it("include Evensum's, for its outbox, its messages set aside and its readers", async () => {
    const asked = await askedBy([outboxLag, messagesSetAside, readerLag]);
    expect(asked.filter((name) => name.startsWith("evensum_"))).toEqual([
      "evensum_outbox_lag_seconds",
      "evensum_messages_set_aside",
      "evensum_reader_lag_messages",
    ]);
  });
});
