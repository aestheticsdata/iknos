import type { Config } from "@config/env.validation";
import type { CRON_STATUS, EXTERNAL_API, ZEUS_ENDPOINT } from "../zeus-names";

export type ZeusEndpoint = (typeof ZEUS_ENDPOINT)[keyof typeof ZEUS_ENDPOINT];
export type CronStatus = (typeof CRON_STATUS)[keyof typeof CRON_STATUS];
export type ExternalApi = (typeof EXTERNAL_API)[keyof typeof EXTERNAL_API];

export type ZeusSettings = Pick<Config, "zeusIngestUrl" | "zeusIngestToken" | "zeusAppName">;

/** A scheduled job, under the name and the expression Zeus knows it by. */
export type CronJob = { cron: string; schedule: string };

/** How a run ended. The summary leaves the server: counts and fixed words only. */
export type CronOutcome = { status: CronStatus; summary: string };

/** One call to an outside service. `failure` is null when the service answered, even to say no. */
export type ExternalCall = { api: ExternalApi; startedAt: Date; failure: string | null };

/** The calls to one service since the last count was sent. */
export type CallCount = { total: number; failed: number; sumMs: number; maxMs: number };
