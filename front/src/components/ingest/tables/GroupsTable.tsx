import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { cn } from "@lib/utils";
import { INGEST_TEXT } from "@text/ingest";

import type { GroupsTableProps } from "@components/ingest/interfaces/ingestScreenTypes";

/** librdkafka's word for a group that has members and an assignment. */
const STABLE = "stable";

/** The consumer groups on the logs topic (IKN-144): members, state, lag. */
export const GroupsTable = ({ groups }: GroupsTableProps) => (
  <section
    className="flex min-w-0 flex-col rounded-xl border border-ink-800 bg-ink-900"
    data-testid="ingest-groups"
  >
    <h2 className="px-4 pt-4 pb-2 text-sm font-medium text-slate-200">{INGEST_TEXT.groupsTitle}</h2>
    <div className="ik-scroll-x overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-ink-800 text-slate-500">
          <tr>
            <th className="px-4 py-2 font-normal">{INGEST_TEXT.colGroup}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colMembers}</th>
            <th className="px-4 py-2 font-normal">{INGEST_TEXT.colState}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colLag}</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {groups.map((group) => (
            <tr
              key={group.groupId}
              className="border-b border-ink-850 transition-colors duration-150 last:border-0 hover:bg-ink-850"
            >
              <td className="px-4 py-2 text-slate-200">{group.groupId}</td>
              <td className="px-4 py-2 text-right text-slate-300">{group.members}</td>
              <td className="px-4 py-2">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-micro",
                    group.state === STABLE ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300",
                  )}
                >
                  {group.state}
                </span>
              </td>
              <td className="px-4 py-2 text-right text-slate-300">
                {group.lag === null ? MISSING : formatCount(group.lag)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
