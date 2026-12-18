import { CHECKS } from "@lib/interfaces/aiRunTypes";

import type { Checks } from "@lib/interfaces/aiRunTypes";

/** One colour per check result (IKN-131): emerald passed, red failed, slate no checks or pending. */
export const CHECK_FILL: Record<Checks, string> = {
  [CHECKS.passed]: "var(--color-emerald-500)",
  [CHECKS.failed]: "var(--color-red-500)",
  [CHECKS.pending]: "var(--color-slate-500)",
  [CHECKS.none]: "var(--color-slate-500)",
};
