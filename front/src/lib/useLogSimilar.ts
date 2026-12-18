"use client";

import { logSimilarUrl } from "@lib/logQuery";
import { usePolledResource } from "@lib/usePolledResource";
import { LOGS_TEXT } from "@text/logs";

import type { LogSimilar } from "@lib/interfaces/logSimilarTypes";
import type { LogRow } from "@lib/logTypes";

/**
 * The same message over the last day, for the line in the detail panel (IKN-129). Read once per
 * line, not polled. A row from the live tail has not been read back yet, so its id may not be
 * queryable for a moment; the panel shows the error state with Retry rather than a guess.
 */
export const useLogSimilar = (row: LogRow | null) =>
  usePolledResource<LogSimilar>(row ? logSimilarUrl(row) : null, null, LOGS_TEXT.similarFailed);
