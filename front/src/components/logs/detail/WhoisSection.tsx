"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { Button } from "@components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@components/ui/collapsible";
import { WHOIS_STATUS } from "@lib/interfaces/whoisTypes";
import { MISSING } from "@lib/missing";
import { useWhois } from "@lib/useWhois";
import { whoisNetwork, whoisPlace, whoisUnknown } from "@lib/whoisFormat";
import { LOGS_TEXT } from "@text/logs";
import { ChevronDown } from "lucide-react";
import { useEffect } from "react";

import type { WhoisSectionProps } from "@components/logs/detail/interfaces/detailTypes";

/**
 * IP · whois (IKN-129): org, ASN, place, domain. Folded until asked; opening it runs the lookup
 * (cached by the API), so a panel that is only glanced at never calls the provider.
 */
export const WhoisSection = ({ ip, open, onOpenChange }: WhoisSectionProps) => {
  const whois = useWhois(ip);
  const { requested, lookup } = whois;

  useEffect(() => {
    if (open && !requested) lookup();
  }, [open, requested, lookup]);

  const answer = whois.answer;
  const rows: [string, string | null][] = answer
    ? [
        [LOGS_TEXT.whoisOrg, answer.org ?? answer.isp],
        [LOGS_TEXT.whoisAsn, answer.asn === null ? null : `AS${answer.asn}`],
        [LOGS_TEXT.whoisCountry, whoisPlace(answer)],
        [LOGS_TEXT.whoisDomain, answer.domain ?? whoisNetwork(answer)],
      ]
    : [];

  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className="rounded-lg border border-ink-800 bg-ink-900"
    >
      <CollapsibleTrigger className="group/whois flex w-full items-center justify-between px-3 py-2 text-xs text-slate-300">
        <span>{LOGS_TEXT.whoisSection}</span>
        <ChevronDown
          className="size-3.5 text-slate-500 transition-transform duration-200 group-data-[state=open]/whois:rotate-180"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        <div
          className="flex flex-col gap-1.5 px-3 pb-3 font-mono text-xs"
          data-testid="whois-answer"
        >
          {whois.loading ? (
            <LoadingNote>{LOGS_TEXT.loading}</LoadingNote>
          ) : whois.error ? (
            <span className="flex items-center gap-2 text-red-400">
              {whois.error}
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2"
                onClick={lookup}
              >
                {LOGS_TEXT.retry}
              </Button>
            </span>
          ) : answer && answer.status === WHOIS_STATUS.unknown ? (
            <span className="text-slate-500">{whoisUnknown(answer.reason)}</span>
          ) : (
            rows.map(([label, value]) => (
              <span
                key={label}
                className="flex justify-between gap-3"
              >
                <span className="text-slate-500">{label}</span>
                <span className={value ? "truncate text-slate-200" : "text-slate-500"}>{value ?? MISSING}</span>
              </span>
            ))
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
