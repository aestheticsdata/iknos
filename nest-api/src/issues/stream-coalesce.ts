import { COALESCE_WINDOW_MS, isContinuation } from "./coalesce";

import type { Exception, GroupableRow } from "./coalesce";
import type { HeldException, StreamGrouping } from "./interfaces/issueTypes";

/**
 * How long an exception is held after it arrived, waiting for a continuation line from the next
 * batch, before it is counted anyway. Twice the window `coalesce` allows between a header and its
 * frames: past this, no frame can still join it.
 */
export const HOLD_MS = 2 * COALESCE_WINDOW_MS;

/**
 * `coalesce` over a stream (IKN-118): the same joining rules, across batch boundaries.
 *
 * The table pass sees a settled window of rows; the Kafka grouper sees one batch from one partition
 * at a time, and a batch can end between a stack's header and its frames. So the **last exception
 * of each service is held** instead of counted: the next batch is folded onto it first, exactly as
 * if both had arrived together. What a new header or a later batch closes is counted; what is
 * still open is handed back as `held`.
 *
 * Order is the partition's, which is the order the collector read the file — the order `coalesce`
 * needs. Records of one service are keyed to one partition, so a service's stack never spans two.
 * A continuation joins only an exception of its own service within `COALESCE_WINDOW_MS` of its
 * head, and an orphan is dropped, as in `coalesce`.
 */
export function coalesceStream(rows: GroupableRow[], held: HeldException[], now: number): StreamGrouping {
  const exceptions: Exception[] = held.map((h) => h.exception);
  const heldAt = new Map(held.map((h) => [h.exception, h.heldAt]));
  const open = new Map<string, Exception>(held.map((h) => [h.exception.head.service, h.exception]));

  for (const row of rows) {
    const current = open.get(row.service);
    if (isContinuation(row.message)) {
      if (current === undefined) continue;
      if (row.ts.getTime() - current.head.ts.getTime() > COALESCE_WINDOW_MS) {
        open.delete(row.service);
        continue;
      }
      current.frames.push(row.message);
      continue;
    }
    const exception: Exception = { head: row, frames: [] };
    exceptions.push(exception);
    open.set(row.service, exception);
  }

  const stillOpen = new Set(open.values());
  return {
    closed: exceptions.filter((e) => !stillOpen.has(e)),
    held: exceptions
      .filter((e) => stillOpen.has(e))
      .map((exception) => ({ exception, heldAt: heldAt.get(exception) ?? now })),
  };
}

/** Held exceptions nothing joined for `HOLD_MS`: what the idle flush counts. */
export function expireHeld(held: HeldException[], now: number): StreamGrouping {
  const due = (h: HeldException) => now - h.heldAt >= HOLD_MS;
  return { closed: held.filter(due).map((h) => h.exception), held: held.filter((h) => !due(h)) };
}
