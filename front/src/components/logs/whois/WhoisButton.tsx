"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { LOGS_TEXT } from "@text/logs";

import type { WhoisLookup } from "@lib/interfaces/whoisTypes";

type WhoisButtonProps = {
  ip: string;
  whois: WhoisLookup;
};

/**
 * The one control that asks about an address (IKN-73) — the only way a whois request starts.
 *
 * Stops the click where it lands: both sites put it inside something clickable of its own (the
 * grouped row narrows the stream), and a lookup must not also be a filter. Disabled while its own
 * answer is in flight, so a double-click is one request rather than two.
 */
export const WhoisButton = ({ ip, whois }: WhoisButtonProps) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="inline-flex">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            whois.lookup();
          }}
          disabled={whois.loading}
          aria-label={LOGS_TEXT.whoisLabel(ip)}
          data-testid="whois-lookup"
          className="text-kicker transition-colors duration-150 ease-out hover:text-slate-100 disabled:opacity-60 text-slate-500"
        >
          {LOGS_TEXT.whois}
        </button>
      </span>
    </TooltipTrigger>
    <TooltipContent>{LOGS_TEXT.whoisHint}</TooltipContent>
  </Tooltip>
);
