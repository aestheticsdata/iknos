/** Where each kind of report goes, beside the address of the cron runs. */
export const ZEUS_ENDPOINT = {
  cronRuns: "cron-runs",
  callFailures: "external-call-failures",
  callRollups: "external-call-rollups",
} as const;

export const CRON_STATUS = {
  ok: "ok",
  failed: "failed",
  /** It ran and had nothing to do. */
  skipped: "skipped",
} as const;

/** The services outside, as Zeus lists them. */
export const EXTERNAL_API = {
  ipwho: "ipwho.is",
  spira: "spira",
} as const;
