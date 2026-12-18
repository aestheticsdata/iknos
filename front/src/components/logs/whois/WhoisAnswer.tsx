"use client";

import { LoadingNote } from "@components/states/LoadingNote";
import { Tooltip, TooltipContent, TooltipTrigger } from "@components/ui/tooltip";
import { WHOIS_STATUS } from "@lib/interfaces/whoisTypes";
import { TONE, TONE_TEXT } from "@lib/toneInk";
import { cn } from "@lib/utils";
import { whoisNetwork, whoisPlace, whoisUnknown } from "@lib/whoisFormat";
import { LOGS_TEXT } from "@text/logs";

import type { IpWhois, WhoisLookup } from "@lib/interfaces/whoisTypes";

type WhoisAnswerProps = {
  whois: WhoisLookup;
  className?: string;
};

/**
 * What a lookup said, where it was asked (IKN-73). Nothing at all until it has been asked.
 *
 * Every outcome is a sentence: the place and the network when the provider knew, a stated
 * `unknown` with its reason when it did not, and the same when the API itself could not be
 * reached — never a spinner left running, never a blank.
 *
 * `aria-live` so the answer is read out where it lands: the button that asked stays focused and the
 * reader is not moved to find it.
 */
export const WhoisAnswer = ({ whois, className }: WhoisAnswerProps) => {
  if (!whois.requested) return null;

  return (
    <div
      aria-live="polite"
      data-testid="whois-answer"
      className={cn("animate-in text-row", className)}
    >
      <WhoisBody whois={whois} />
    </div>
  );
};

const WhoisBody = ({ whois }: WhoisAnswerProps) => {
  if (whois.loading) {
    return (
      <span className="text-slate-500">
        <LoadingNote>{LOGS_TEXT.whoisLoading}</LoadingNote>
      </span>
    );
  }

  if (whois.error !== null) {
    return <span className={TONE_TEXT[TONE.warn]}>{whois.error}</span>;
  }

  return whois.answer === null ? null : <WhoisFacts answer={whois.answer} />;
};

type WhoisFactsProps = { answer: IpWhois };

const WhoisFacts = ({ answer }: WhoisFactsProps) => {
  if (answer.status !== WHOIS_STATUS.found) {
    return (
      <span
        data-whois-status={answer.status}
        className="text-slate-500"
      >
        {whoisUnknown(answer.reason)}
      </span>
    );
  }

  const place = whoisPlace(answer);
  const network = whoisNetwork(answer);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex flex-col"
          data-whois-status={answer.status}
          data-whois-cached={answer.cached}
        >
          {place !== null && <span className="text-slate-100">{place}</span>}
          {network !== null && <span className="text-slate-400">{network}</span>}
          {place === null && network === null && <span className="text-slate-500">{whoisUnknown(answer.reason)}</span>}
        </span>
      </TooltipTrigger>
      <TooltipContent>{answer.cached ? LOGS_TEXT.whoisCached : LOGS_TEXT.whoisFresh}</TooltipContent>
    </Tooltip>
  );
};
