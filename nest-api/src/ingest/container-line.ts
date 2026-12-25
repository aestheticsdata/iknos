import type { FollowedContainer, LogCursors, StampedLine } from "./interfaces/container-log-types";

/** Docker writes nine decimals and `Z`, always, so two stamps compare as text. */
const STAMPED = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{9}Z) ?(.*)$/s;
const NAME = /^[a-z0-9][a-z0-9_-]*$/;
const ID = /^[0-9a-f]{64}$/;
const CURSOR_KEPT_MS = 7 * 86_400_000;

/** The labels Compose puts on what it creates. A container without them, such as a CI job, is not followed. */
export const PS_ARGS = [
  "ps",
  "--no-trunc",
  "--filter",
  "label=com.docker.compose.service",
  "--format",
  '{{.ID}}\t{{.Label "com.docker.compose.project"}}\t{{.Label "com.docker.compose.service"}}',
];

export function readStampedLine(line: string): StampedLine | null {
  const match = STAMPED.exec(line);
  return match ? { stamp: match[1], text: match[2] } : null;
}

/** The names become file names, so anything else than Compose's own alphabet is left out. */
export function readContainers(stdout: string): FollowedContainer[] {
  return stdout.split("\n").flatMap((line) => {
    const [id, project, service] = line.trim().split("\t");
    if (!ID.test(id ?? "") || !NAME.test(project ?? "") || !NAME.test(service ?? "")) return [];
    return [{ id, service: `${project}-${service}` }];
  });
}

/** Forgets the containers silent for a week. One that still runs is followed, and keeps its cursor in memory. */
export function recentCursors(cursors: LogCursors, now: number): LogCursors {
  return Object.fromEntries(Object.entries(cursors).filter(([, stamp]) => now - Date.parse(stamp) < CURSOR_KEPT_MS));
}
