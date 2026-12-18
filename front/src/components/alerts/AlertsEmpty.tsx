import { Button } from "@components/ui/button";
import { ALERTS_TEXT } from "@text/alerts";
import { CircleCheck } from "lucide-react";

import type { AlertsEmptyProps } from "@components/alerts/interfaces/alertsScreenTypes";

/**
 * An empty tab. On the firing tab it is good news, said as such with a way to the rules (IKN-134);
 * on the others the scoped sentence says which question it answered.
 */
export const AlertsEmpty = ({ message, good, onSeeRules }: AlertsEmptyProps) =>
  good ? (
    <section
      className="flex flex-col items-center gap-2 rounded-xl border border-ink-800 bg-ink-900 px-6 py-10 text-center"
      data-testid="alerts-empty"
    >
      <CircleCheck
        aria-hidden="true"
        className="size-6 text-emerald-400"
      />
      <h2 className="font-display text-base font-semibold text-slate-50">{ALERTS_TEXT.noneFiring}</h2>
      <p className="text-xs text-slate-400">{message}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-2 border-ink-800 text-xs"
        onClick={onSeeRules}
      >
        {ALERTS_TEXT.seeRules}
      </Button>
    </section>
  ) : (
    <p
      className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400"
      data-testid="alerts-empty"
    >
      {message}
    </p>
  );
