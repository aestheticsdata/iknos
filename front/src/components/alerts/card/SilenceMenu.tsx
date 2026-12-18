import { Button } from "@components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@components/ui/dropdown-menu";
import { SILENCE_DURATION } from "@lib/interfaces/alertScreenTypes";
import { ALERTS_TEXT } from "@text/alerts";
import { ChevronDown } from "lucide-react";

import type { SilenceMenuProps } from "@components/alerts/interfaces/alertsScreenTypes";

/** Silence ▾ (IKN-134, ANSWERS §17): 15 min, 1 h, 4 h, 24 h, or until the alert resolves. */
export const SilenceMenu = ({ onSilence }: SilenceMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        variant="outline"
        size="sm"
        className="border-ink-800 text-xs"
        data-testid="alert-silence-menu"
      >
        {ALERTS_TEXT.silenceMenu}
        <ChevronDown aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="start"
      className="border-ink-800"
    >
      {Object.values(SILENCE_DURATION).map((duration) => (
        <DropdownMenuItem
          key={duration}
          onSelect={() => onSilence(duration)}
          data-testid="alert-silence"
          data-duration={duration}
        >
          {ALERTS_TEXT.silenceFor[duration]}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
