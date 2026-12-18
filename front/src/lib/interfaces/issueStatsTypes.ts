/** Mirrors `contracts/issue-page.ts` (IKN-133). */
export type WidespreadIssue = {
  type: string | null;
  message: string;
  services: string[];
  fingerprint: string;
};

/** Mirrors `contracts/issue-page.ts` (IKN-133): the issues screen's three stats. */
export type IssueStats = {
  newLast24h: number;
  events7d: number;
  widespread: WidespreadIssue | null;
};
