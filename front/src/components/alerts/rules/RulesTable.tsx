"use client";

import { SEVERITY_CHIP, severityOf } from "@components/alerts/severityInk";
import { TableSkeleton } from "@components/states/TableSkeleton";
import { formatDuration } from "@lib/alertFormat";
import { formatAgo } from "@lib/issueFormat";
import { MISSING } from "@lib/missing";
import { useAlertRules } from "@lib/useAlertScreen";
import { cn } from "@lib/utils";
import { ALERTS_TEXT } from "@text/alerts";

/**
 * The Rules tab (IKN-134, ANSWERS §18), read-only: rules are code, so this shows what the engine
 * evaluates — expression in mono, severity, the services that raised it this week, when it last
 * fired and whether it fires now.
 */
export const RulesTable = () => {
  const rules = useAlertRules(true);
  const now = Date.now();

  if (rules.data === null) {
    return rules.error ? <p className="p-4 text-xs text-slate-500">{rules.error}</p> : <TableSkeleton />;
  }

  return (
    <section
      className="flex flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900"
      data-testid="alerts-rules"
    >
      <div className="ik-scroll-x overflow-x-auto">
        <table className="w-full min-w-3xl text-left text-xs">
          <thead className="border-b border-ink-800 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-normal">{ALERTS_TEXT.rulesCols.rule}</th>
              <th className="px-4 py-2 font-normal">{ALERTS_TEXT.rulesCols.severity}</th>
              <th className="px-4 py-2 font-normal">{ALERTS_TEXT.rulesCols.services}</th>
              <th className="px-4 py-2 font-normal">{ALERTS_TEXT.rulesCols.lastFired}</th>
              <th className="px-4 py-2 font-normal">{ALERTS_TEXT.rulesCols.state}</th>
            </tr>
          </thead>
          <tbody>
            {rules.data.map((rule) => (
              <tr
                key={rule.key}
                className="border-b border-ink-800 align-top transition-colors duration-150 last:border-b-0 hover:bg-ink-850"
                data-testid="alert-rule"
                data-rule={rule.key}
              >
                <td className="flex flex-col gap-1 px-4 py-2.5">
                  <span className="text-slate-100">{rule.title}</span>
                  <code className="font-mono text-micro break-all text-slate-400">{rule.expr}</code>
                  {rule.forMs > 0 && (
                    <span className="text-micro text-slate-500">{ALERTS_TEXT.forHold(formatDuration(rule.forMs))}</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "rounded-md border px-1.5 py-0.5 font-mono text-micro uppercase",
                      SEVERITY_CHIP[severityOf(rule.severity)],
                    )}
                  >
                    {rule.severity}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-400">
                  {rule.services.length > 0 ? rule.services.join(", ") : MISSING}
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-400 tabular-nums">
                  {rule.lastFiredAt === null ? ALERTS_TEXT.ruleNever : formatAgo(rule.lastFiredAt, now)}
                </td>
                <td className={cn("px-4 py-2.5 font-mono", rule.firing > 0 ? "text-red-400" : "text-slate-500")}>
                  {rule.firing > 0 ? ALERTS_TEXT.ruleFiring(rule.firing) : ALERTS_TEXT.ruleQuiet}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-ink-800 px-4 py-2 text-micro text-slate-500">{ALERTS_TEXT.rulesNote}</p>
    </section>
  );
};
