import type { AlertRuleRow } from "@contracts/alert-screen";
import type { RuleActivity } from "./interfaces/alert-screen-types";
import type { Rule } from "./rule";

/**
 * The Rules tab's rows (IKN-134): every registered rule in evaluation order, joined with what the
 * alert table says it did. A rule that never opened an alert still shows, with no services.
 */
export function ruleRows(rules: readonly Rule[], activity: RuleActivity[]): AlertRuleRow[] {
  const byKey = new Map(activity.map((row) => [row.ruleKey, row]));
  return rules.map((rule) => {
    const seen = byKey.get(rule.key);
    return {
      key: rule.key,
      title: rule.title,
      expr: rule.expr,
      severity: rule.severity,
      threshold: rule.threshold,
      unit: rule.unit,
      forMs: rule.forMs,
      services: seen?.services ? seen.services.split(",") : [],
      lastFiredAt: seen?.lastFiredAt ? seen.lastFiredAt.toISOString() : null,
      firing: Number(seen?.firing ?? 0),
    };
  });
}
