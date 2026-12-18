import type { ServiceHealth } from "@lib/services";

/** A health dot's fill per probe state; `stale` is amber, "go look", not "it is down" (IKN-8). */
export const HEALTH_DOT: Record<ServiceHealth["status"], string> = {
  ok: "bg-emerald-400",
  error: "bg-red-500",
  stale: "bg-amber-400",
};

/** The sparkline's ink per probe state: neutral while healthy, the state's own hue otherwise. */
export const HEALTH_LINE: Record<ServiceHealth["status"], string> = {
  ok: "var(--color-slate-500)",
  error: "var(--color-red-400)",
  stale: "var(--color-amber-400)",
};

const RANK: Record<ServiceHealth["status"], number> = { ok: 0, stale: 1, error: 2 };

/** A group's dot: its worst probed member, or none when nothing in it is probed. */
export const worstHealth = (statuses: readonly (ServiceHealth["status"] | undefined)[]) =>
  statuses.reduce<ServiceHealth["status"] | null>(
    (worst, status) => (status === undefined || (worst !== null && RANK[worst] >= RANK[status]) ? worst : status),
    null,
  );
