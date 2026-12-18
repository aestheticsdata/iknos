"use client";

import { useSelectedService } from "@lib/chassisState";
import { ISSUES_POLL_MS } from "@lib/useIssues";
import { usePolledResource } from "@lib/usePolledResource";
import { ISSUES_TEXT } from "@text/issues";

import type { IssueStats } from "@lib/interfaces/issueStatsTypes";

/** The issues screen's stats (IKN-133), scoped to the selected service like the counts. */
export const useIssueStats = () => {
  const [service] = useSelectedService();
  const url = service === null ? "/issues/stats" : `/issues/stats?service=${encodeURIComponent(service)}`;
  return usePolledResource<IssueStats>(url, ISSUES_POLL_MS, ISSUES_TEXT.statsFailed);
};
