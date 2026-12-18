"use client";

import { Button } from "@components/ui/button";
import { healthOf } from "@lib/collectorTypes";
import { formatLag } from "@lib/format";
import { useCollectorStatus } from "@lib/useCollector";
import { SHELL_TEXT } from "@text/shell";
import { CircleAlert, TriangleAlert } from "lucide-react";

/**
 * The banners under the top bar (IKN-128, `15-states-empty-loading-error.png`), on every screen
 * until the condition clears: the collector behind (amber), the collector stopped (red, Retry
 * reloads the page). Read from the same poll as the top bar's collector state, so the two cannot
 * disagree.
 */
export const ShellBanners = () => {
  const { status, receivedAt, now } = useCollectorStatus();
  const health = healthOf(status, receivedAt, now);

  if (health === "down") {
    return (
      <div
        role="alert"
        className="flex flex-none animate-fade items-center gap-3 border-b border-red-500/25 bg-red-500/10 px-4 py-2 text-xs text-red-300"
        data-testid="banner-down"
      >
        <CircleAlert
          className="size-4 flex-none text-red-400"
          aria-hidden="true"
        />
        <span className="flex-1">{SHELL_TEXT.downBanner}</span>
        <Button
          size="sm"
          variant="outline"
          className="h-7 border-red-500/30 bg-transparent text-red-300 hover:bg-red-500/15"
          onClick={() => window.location.reload()}
        >
          {SHELL_TEXT.retry}
        </Button>
      </div>
    );
  }

  if (health === "warn") {
    return (
      <div
        role="status"
        className="flex flex-none animate-fade items-center gap-3 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-200"
        data-testid="banner-lag"
      >
        <TriangleAlert
          className="size-4 flex-none text-amber-300"
          aria-hidden="true"
        />
        <span className="flex-1">
          {status?.lagMs ? SHELL_TEXT.lagBanner(formatLag(status.lagMs)) : SHELL_TEXT.lagBannerUnknown}
        </span>
      </div>
    );
  }

  return null;
};
