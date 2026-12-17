import type { CrashPlan, CrashPoint } from "./interfaces/chaosTypes";

/**
 * The two windows the Kafka design exists for (IKN-119, ADR 0001 §6). `scripts/kafka-chaos.ts`
 * kills the API in exactly these places, which random `kill -9`s would only hit by luck:
 *
 * - `afterPublish`: the broker acked a batch, its file offsets are not written yet. A restart
 *   re-reads and re-publishes those lines under the same `event_id`s.
 * - `afterStore`: the writer committed the rows to MySQL, not its Kafka offset yet. A restart
 *   redelivers the batch, and `INSERT IGNORE` on `(event_id, ts)` stores nothing twice.
 */
export const CRASH_POINT = { afterPublish: "after-publish", afterStore: "after-store" } as const;

const POINTS = new Set<string>(Object.values(CRASH_POINT));

/** `IKNOS_CHAOS_CRASH=after-store:3` → `{ point: "after-store", nth: 3 }`; anything else → `null`. */
export function parseCrashPlan(raw: string | undefined): CrashPlan | null {
  const match = /^([a-z-]+):(\d+)$/.exec(raw?.trim() ?? "");
  if (match === null || !POINTS.has(match[1]) || Number(match[2]) < 1) return null;
  return { point: match[1] as CrashPoint, nth: Number(match[2]) };
}

/** A counter per point; `true` on the pass the plan names, and never otherwise. */
export function crashCounter(plan: CrashPlan | null) {
  let passes = 0;
  return (point: CrashPoint) => {
    if (plan === null || plan.point !== point) return false;
    passes += 1;
    return passes === plan.nth;
  };
}

// Not in env.validation: a test hook, never set in an ecosystem file, and unset means a no-op.
const due = crashCounter(parseCrashPlan(process.env.IKNOS_CHAOS_CRASH));

/** SIGKILL this process when `IKNOS_CHAOS_CRASH` names this point and pass. No cleanup, on purpose. */
export function crashPoint(point: CrashPoint): void {
  if (!due(point)) return;
  process.stderr.write(`IKNOS_CHAOS crashing at ${point}\n`);
  process.kill(process.pid, "SIGKILL");
}
