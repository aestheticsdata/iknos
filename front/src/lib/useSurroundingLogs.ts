"use client";

import { LOG_FILTER, useLogQueryState } from "@lib/logQuery";

import type { LogRow } from "@lib/logTypes";

/** "All services ± 30 s" is this wide on each side of the line (IKN-129). */
export const SURROUNDING_MS = 30_000;

/**
 * The detail panel's Surrounding logs (IKN-129). By default every service ±30 s around the line:
 * the service filter is lifted and the window pinned on the minute. The other choice keeps to the
 * line's service and anchors the list on it, so the lines just before and after it sit on either
 * side (the page is fifty lines each way).
 */
export const useSurroundingLogs = () => {
  const { setWindow, clear, setValue, jumpTo } = useLogQueryState();

  const allServices = (row: LogRow) => {
    const at = Date.parse(row.ts);
    clear(LOG_FILTER.service);
    setWindow({
      from: new Date(at - SURROUNDING_MS).toISOString(),
      to: new Date(at + SURROUNDING_MS).toISOString(),
    });
  };

  const sameService = (row: LogRow) => {
    setValue(LOG_FILTER.service, row.service);
    jumpTo(new Date(row.ts));
  };

  return { allServices, sameService };
};
