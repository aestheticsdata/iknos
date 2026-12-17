import { clamp, clampText, MAX_CULPRIT, MAX_LEVEL_NAME, MAX_SERVICE, MAX_TRACE_ID, MAX_TYPE } from "./column-bounds";
import { errorFieldsOf, isGroupable } from "./error-fields";
import { culpritOf, fingerprintOf, normaliseFrames } from "./fingerprint";

import type { Exception } from "./coalesce";
import type { PendingIssue } from "./interfaces/issueTypes";

/**
 * Exceptions → one `PendingIssue` per distinct fingerprint. Shared by the table pass and the Kafka
 * grouper (IKN-118), so the two can never fingerprint the same error differently.
 *
 * **Folding before writing is what keeps this off the database.** A pass over a bad minute may
 * hold two thousand rows and three distinct errors; upserting per occurrence would be two
 * thousand round trips for three answers. `event_count` is summed here and applied once.
 *
 * Expects the exceptions in the order they happened: the last one seen becomes the sample.
 */
export function foldExceptions(exceptions: Exception[]): Map<string, PendingIssue> {
  const pending = new Map<string, PendingIssue>();

  for (const exception of exceptions) {
    const fields = errorFieldsOf(exception);
    if (!isGroupable(exception, fields)) continue;

    const { head } = exception;
    const fingerprint = fingerprintOf({
      service: head.service,
      type: fields.type,
      stack: fields.stack,
      message: fields.message,
    });

    const sample = {
      ts: head.ts,
      traceId: clamp(head.traceId, MAX_TRACE_ID),
      stack: clampText(fields.stack),
      message: clampText(fields.message),
    };
    const existing = pending.get(fingerprint);

    if (existing === undefined) {
      // Clamped here, at the one place a `PendingIssue` is built, rather than at each of the two
      // statements that write one. `error.*` reaches us out of the unclamped `attrs` bag and
      // these columns are VARCHAR(255) and TEXT — see `column-bounds.ts` for what overflowing
      // them costs.
      pending.set(fingerprint, {
        fingerprint,
        service: clamp(head.service, MAX_SERVICE),
        type: clamp(fields.type, MAX_TYPE),
        message: clampText(fields.message),
        culprit: clamp(culpritOf(normaliseFrames(fields.stack)), MAX_CULPRIT),
        level: head.level,
        levelName: clamp(head.levelName, MAX_LEVEL_NAME),
        firstTs: head.ts,
        lastTs: head.ts,
        count: 1,
        sample,
      });
      continue;
    }

    existing.count += 1;
    if (head.ts < existing.firstTs) existing.firstTs = head.ts;
    // The newest occurrence is the sample the modal shows: the most recent stack rather than
    // whichever happened to come first.
    if (head.ts >= existing.lastTs) {
      existing.lastTs = head.ts;
      existing.sample = sample;
    }
  }

  return pending;
}

/** Whether `foldExceptions` would count this exception at all: what the stream grouper dedups. */
export function countsAsIssue(exception: Exception): boolean {
  return isGroupable(exception, errorFieldsOf(exception));
}
