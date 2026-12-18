import { normaliseMessage } from "./fingerprint";

import type { WidespreadIssue } from "@contracts/issue-page";
import type { WidespreadCandidate } from "./interfaces/issueTypes";

/** Issues sharing a type and a normalised message, across services. */
type Group = { services: Set<string>; events: number; top: WidespreadCandidate };

/**
 * The error shared by the most services (IKN-133, ANSWERS §15): issues grouped on their type and
 * normalised message — the fingerprint without its service — and the group spanning the most
 * services wins. Ties go to the group with more events. An error seen by one service only is not
 * "widespread", so a fleet where nothing is shared answers null.
 *
 * Read-time grouping, not a stored second hash: the unresolved set is a few hundred rows, and the
 * grouping key is two columns the table already has.
 */
export function mostWidespread(issues: WidespreadCandidate[]): WidespreadIssue | null {
  const groups = new Map<string, Group>();
  for (const issue of issues) {
    const key = `${issue.type ?? ""}\u0000${normaliseMessage(issue.message)}`;
    const group = groups.get(key) ?? { services: new Set<string>(), events: 0, top: issue };
    group.services.add(issue.service);
    group.events += issue.eventCount;
    if (issue.eventCount > group.top.eventCount) group.top = issue;
    groups.set(key, group);
  }

  let best: Group | null = null;
  for (const group of groups.values()) {
    if (group.services.size < 2) continue;
    if (
      best === null ||
      group.services.size > best.services.size ||
      (group.services.size === best.services.size && group.events > best.events)
    )
      best = group;
  }

  return best === null
    ? null
    : {
        type: best.top.type,
        message: best.top.message,
        services: [...best.services].sort((a, b) => a.localeCompare(b)),
        fingerprint: best.top.fingerprint,
      };
}
