import type { CRASH_POINT } from "../crash-point";

export type CrashPoint = (typeof CRASH_POINT)[keyof typeof CRASH_POINT];

/** Parsed `IKNOS_CHAOS_CRASH`: die at `point` on its `nth` pass. */
export type CrashPlan = { point: CrashPoint; nth: number };
