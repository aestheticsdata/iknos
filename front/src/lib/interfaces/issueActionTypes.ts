/** The issue statuses and the three moves between them (IKN-133), named once. */
export const ISSUE_STATUS = { unresolved: "unresolved", resolved: "resolved", ignored: "ignored" } as const;

export const ISSUE_ACTION = { resolve: "resolve", ignore: "ignore", reopen: "reopen" } as const;

export type IssueAction = (typeof ISSUE_ACTION)[keyof typeof ISSUE_ACTION];
