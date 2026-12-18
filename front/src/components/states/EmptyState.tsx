import { EMPTY } from "@components/states/interfaces/stateTypes";
import { cn } from "@lib/utils";
import { Check, Filter, LocateFixed } from "lucide-react";

import type { EmptyKind, EmptyStateProps } from "@components/states/interfaces/stateTypes";

/** The icon and its ink per kind: neutral for a filter, emerald for good news, cyan for setup. */
const ICON: Record<EmptyKind, { Icon: typeof Filter; ink: string }> = {
  [EMPTY.filter]: { Icon: Filter, ink: "text-slate-400" },
  [EMPTY.good]: { Icon: Check, ink: "text-emerald-400" },
  [EMPTY.setup]: { Icon: LocateFixed, ink: "text-cyan-400" },
};

/**
 * An empty card body (IKN-127). Short copy that says what to do next, and the action to do it —
 * Clear filters, See the rules, Copy endpoint. Same shape on every screen.
 */
export const EmptyState = ({ kind, title, body, actions, className }: EmptyStateProps) => {
  const { Icon, ink } = ICON[kind];

  return (
    <div className={cn("flex flex-col items-start gap-3 p-6", className)}>
      <span className="grid size-9 place-items-center rounded-lg border border-ink-800 bg-ink-850">
        <Icon
          className={cn("size-4", ink)}
          aria-hidden="true"
        />
      </span>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-slate-200">{title}</p>
        {body ? <div className="text-sm text-slate-400">{body}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
};
