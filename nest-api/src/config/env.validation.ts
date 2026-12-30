import { hostname } from "node:os";
import { plainToInstance } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from "class-validator";
import { ROLE } from "./role";
import { DEFAULT_KAFKA_BROKER, INGEST_TRANSPORT } from "./transport";

import type { ValidationError } from "class-validator";
import type { Role } from "./interfaces/role-types";
import type { IngestTransport } from "./interfaces/transport-types";

/** IKN-63 — see `IKNOS_SCRAPE_INTERVAL_SECONDS` below. Was a hard-coded 15 until then. */
export const DEFAULT_SCRAPE_INTERVAL_SECONDS = 30;

/** IKN-20 — see `IKNOS_ROLLUP_RETENTION_DAYS` below. */
export const DEFAULT_ROLLUP_RETENTION_DAYS = 90;

/** IKN-87 — see `IKNOS_OTLP_TOKEN_RATE_PER_MINUTE` below. */
export const DEFAULT_OTLP_TOKEN_RATE_PER_MINUTE = 120;

/** IKN-87 — see `IKNOS_OTLP_IP_RATE_PER_MINUTE` below. */
export const DEFAULT_OTLP_IP_RATE_PER_MINUTE = 240;

/** IKN-96 — see `IKNOS_SPIRA_URL` below. */
export const DEFAULT_SPIRA_URL = "https://spira.1991computer.com";

/** IKN-87 v2 — see `IKNOS_CONTENT_MAX_RETENTION_DAYS` below. */
export const DEFAULT_CONTENT_MAX_RETENTION_DAYS = 30;

/** IKN-157. What each role is called in Zeus's registry — see `ZEUS_APP_NAME` below. */
const ZEUS_NAME: Record<Role, string> = { [ROLE.central]: "iknos", [ROLE.collector]: "iknos-collector" };

/**
 * Boot-time contract. Every variable the API needs is declared here, and a missing or malformed
 * one stops the process at startup instead of surfacing as a confusing failure three hours later
 * on the first request that happens to need it.
 *
 * Keep this in sync with `ecosystem.config.example.js` and `.env.example`. The asymmetry is
 * one-way: everything declared below must appear in both, never the reverse. `NODE_ENV` is PM2's
 * to set, and `SHADOW_DATABASE_URL` belongs to `prisma migrate dev` and never exists in
 * production — neither is declared here.
 *
 * Nothing here controls registration. The instance seals itself once the account exists,
 * enforced by a UNIQUE constraint rather than a flag: there is no line to forget to set, and
 * none to switch back on by accident while debugging at two in the morning.
 */
class EnvironmentVariables {
  @IsString()
  @MinLength(1, { message: "DATABASE_URL must not be empty" })
  DATABASE_URL!: string;

  @IsString()
  @MinLength(1, { message: "REDIS_URL must not be empty" })
  REDIS_URL!: string;

  @IsInt({ message: "IKNOS_PORT must be a whole number between 1 and 65535" })
  @Min(1, { message: "IKNOS_PORT must be a whole number between 1 and 65535" })
  @Max(65535, { message: "IKNOS_PORT must be a whole number between 1 and 65535" })
  IKNOS_PORT!: number;

  @IsIn(["trace", "debug", "info", "warn", "error"], {
    message: "IKNOS_LOG_LEVEL must be one of trace, debug, info, warn, error",
  })
  IKNOS_LOG_LEVEL!: string;

  /** Long enough to sign cookies with real entropy — `openssl rand -base64 48` clears it. */
  @IsString()
  @MinLength(64, {
    message: "IKNOS_COOKIE_SECRET must be at least 64 characters — generate one with `openssl rand -base64 48`",
  })
  IKNOS_COOKIE_SECRET!: string;

  /**
   * Days of logs kept. One is the floor rather than zero: retention is implemented as
   * `DROP PARTITION` over whole days, so a window of zero would drop the partition currently
   * being written to.
   */
  @IsInt({ message: "IKNOS_RETENTION_DAYS must be a number" })
  @Min(1, { message: "IKNOS_RETENTION_DAYS must be at least 1" })
  IKNOS_RETENTION_DAYS!: number;

  /**
   * Days of raw metric, probe and machine samples kept (IKN-8). Its own knob and not the logs':
   * raw metrics run to ~1.4M rows per day per scraped service, and shortening their window must
   * never shorten the log window with it. Optional — three days unless said otherwise; long
   * ranges are the hourly rollups' job (IKN-20).
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_METRIC_RETENTION_DAYS must be a number" })
  @Min(1, { message: "IKNOS_METRIC_RETENTION_DAYS must be at least 1" })
  IKNOS_METRIC_RETENTION_DAYS?: number;

  /**
   * Days of hourly rollups kept (IKN-20). Optional — 90. One row per series per hour is about 1 % of
   * the raw samples of that day, but it is kept thirty times longer: ~1 000 series on ks-b is
   * ~550 MB at 90 days and ~2.2 GB at a year. The ticket asked for a year; 90 was chosen against
   * that figure on 2026-10-09.
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_ROLLUP_RETENTION_DAYS must be a number" })
  @Min(1, { message: "IKNOS_ROLLUP_RETENTION_DAYS must be at least 1" })
  IKNOS_ROLLUP_RETENTION_DAYS?: number;

  /**
   * Seconds between two scrapes of every `/metrics` (IKN-63). Optional — 30 unless said otherwise.
   *
   * **At most 60, and 30 by default rather than 60.** The finest grid a chart draws is a minute
   * (`MIN_METRIC_BUCKET_MS`): at 60 s each minute holds exactly one reading, and ordinary jitter
   * leaves some minute empty — a hole in the chart that is the scrape's punctuality, not the
   * service. At 30 s every minute holds two, and only a missed scrape can empty one. Above 60 the
   * holes are guaranteed. No alert rule needs finer than a minute: the engine runs every 60 s and
   * the two metric rules read ten-minute windows.
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_SCRAPE_INTERVAL_SECONDS must be a number" })
  @Min(5, { message: "IKNOS_SCRAPE_INTERVAL_SECONDS must be at least 5" })
  @Max(60, { message: "IKNOS_SCRAPE_INTERVAL_SECONDS must be at most 60 — the charts' finest grid is a minute" })
  IKNOS_SCRAPE_INTERVAL_SECONDS?: number;

  @IsString()
  @MinLength(1, { message: "IKNOS_PM2_LOG_GLOB must not be empty" })
  IKNOS_PM2_LOG_GLOB!: string;

  /**
   * CAR-30. A folder where the logs of this host's Compose containers are copied, to be read like PM2's.
   * Optional: unset, no container is followed and `docker` is never called. Iknos must be able to run `docker`.
   */
  @IsOptional()
  @IsString()
  IKNOS_CONTAINER_LOG_DIR?: string;

  /**
   * The token browsers present on `POST /api/ingest` (IKN-29).
   *
   * **Optional, and the route is inert without it.** Every other variable here is required
   * because the API cannot do its job without one; this one gates a feature, and making it
   * required would mean an existing deployment refuses to boot after a `git pull` until someone
   * edits a chmod-600 file on the server. Absent, the route answers 503 — closed, and closed
   * loudly, without taking the rest of the API down with it.
   *
   * It ships inside a JavaScript bundle, so it is **not a secret**: it names a sender, the way
   * Sentry's DSN key does. The real protection is the service registry, the origin allowlist and
   * the rate limit. Length is asked for anyway so it cannot be guessed by hand.
   */
  @IsOptional()
  @IsString()
  @MinLength(24, {
    message: "IKNOS_INGEST_TOKEN must be at least 24 characters — generate one with `openssl rand -base64 24`",
  })
  IKNOS_INGEST_TOKEN?: string;

  /**
   * Comma-separated origins allowed to POST logs, e.g.
   * `https://pfa.1991computer.com,https://iknos.1991computer.com`.
   *
   * Empty means no origin check, which is what a server-to-server caller needs — a `curl` or a
   * pino transport sends no `Origin` header at all. The check only ever applies to a request
   * that presented one, so leaving this unset does not weaken anything a browser could exploit;
   * it simply stops distinguishing browsers.
   */
  @IsOptional()
  @IsString()
  IKNOS_INGEST_ORIGINS?: string;

  /**
   * The bearer token Zeus presents on `GET /api/sli` (IKN-88), to read a service's error rate and
   * latency around a deploy.
   *
   * Optional for the reason `IKNOS_INGEST_TOKEN` is: absent, the route answers 503 and nothing else
   * changes. Unlike that one it **is** a secret — it never leaves ks-b, and it is the only check on
   * the route besides nginx refusing it from outside the box. Zeus holds the same value.
   */
  @IsOptional()
  @IsString()
  @MinLength(24, {
    message: "IKNOS_SLI_TOKEN must be at least 24 characters — generate one with `openssl rand -base64 24`",
  })
  IKNOS_SLI_TOKEN?: string;

  /**
   * The bearer token Itinera presents on `/api/itinera/*` (IKN-124), to read an operation's figures
   * and the line a console request left. Optional: absent, both routes answer 503. A secret, held
   * only by Itinera's ecosystem file on the same machine.
   */
  @IsOptional()
  @IsString()
  @MinLength(24, {
    message: "IKNOS_ITINERA_TOKEN must be at least 24 characters — generate one with `openssl rand -base64 24`",
  })
  IKNOS_ITINERA_TOKEN?: string;

  /**
   * The bearer token Castellum's API presents on `GET /api/castellum/services` (IKN-154). Optional:
   * absent or blank, the route answers 503. A secret, held only by Castellum's API on ks-b.
   */
  @ValidateIf((env: EnvironmentVariables) => Boolean(env.IKNOS_CASTELLUM_TOKEN?.trim()))
  @IsString()
  @MinLength(24, {
    message: "IKNOS_CASTELLUM_TOKEN must be at least 24 characters — generate one with `openssl rand -base64 24`",
  })
  IKNOS_CASTELLUM_TOKEN?: string;

  /**
   * The name the host badge shows, and the scope a host-wide alert opens under (IKN-65).
   *
   * **Optional, and `os.hostname()` when unset** — so a laptop with nothing configured says its own
   * name, which is true, instead of a server's, which was not. Set it where the machine's hostname
   * is not the name people use for it (`ks-b`), and in the mock world, where the corpus stamps
   * `web01` on every line and the badge has to tell the same story. No branch on the environment
   * anywhere: the configuration says which machine this is, and the code does not guess.
   */
  @IsOptional()
  @IsString()
  IKNOS_HOST_LABEL?: string;

  /**
   * IKN-122. `central` (the default) or `collector` — see `role.ts`. A collector's
   * `IKNOS_HOST_LABEL` is what its rows are tagged with, so it must be set there.
   */
  @IsOptional()
  @IsIn(Object.values(ROLE), { message: `IKNOS_ROLE must be one of ${Object.values(ROLE).join(", ")}` })
  IKNOS_ROLE?: Role;

  /**
   * nginx's shared access log, which every vhost without a file of its own writes to (IKN-84).
   * Unset means ks-b's path; blank means there is none to read.
   */
  @IsOptional()
  @IsString()
  IKNOS_NGINX_SHARED_LOG?: string;

  /**
   * IKN-115, ADR 0001 §9. `direct` (the default) writes lines straight into MySQL, as Iknos always
   * has; `kafka` publishes them to `iknos.logs.v1` and leaves the storing to the writer consumer.
   */
  @IsOptional()
  @IsIn(Object.values(INGEST_TRANSPORT), {
    message: `IKNOS_INGEST_TRANSPORT must be one of ${Object.values(INGEST_TRANSPORT).join(", ")}`,
  })
  IKNOS_INGEST_TRANSPORT?: IngestTransport;

  /**
   * IKN-120. The OpenAPI document at `/api/docs-json` (no UI since IKN-123: Itinera reads it). On unless set to
   * `false`: the ingest and OTLP contracts are meant to be read by the apps that call them, and every
   * session-only route still needs the cookie to be tried.
   */
  @IsOptional()
  @IsIn(["true", "false"], { message: "IKNOS_OPENAPI_ENABLED must be true or false" })
  IKNOS_OPENAPI_ENABLED?: string;

  /** IKN-115. Comma-separated `host:port`; unset means the broker on loopback, `127.0.0.1:6902`. */
  @IsOptional()
  @IsString()
  IKNOS_KAFKA_BROKERS?: string;

  /**
   * Requests a minute one OTLP token may make on `POST /api/otlp/v1/traces` (IKN-87). Optional —
   * 120 unless said otherwise.
   *
   * The Officina exporters batch: one flush every few seconds while a pipeline runs, plus the
   * beacon on page hide. Two a second is a tab doing something wrong, and the cap is what turns a
   * runaway loop in one demo into a bounded number of rows instead of a full disk. Per token, so
   * one misbehaving app cannot spend another's budget.
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_OTLP_TOKEN_RATE_PER_MINUTE must be a whole number" })
  @Min(1, { message: "IKNOS_OTLP_TOKEN_RATE_PER_MINUTE must be at least 1" })
  IKNOS_OTLP_TOKEN_RATE_PER_MINUTE?: number;

  /**
   * Requests a minute one client address may make on the same route, valid token or not
   * (IKN-87). Optional — 240.
   *
   * Counted **before** the token is looked up, so it is also what bounds a caller guessing tokens:
   * every guess costs a database read, and this is the ceiling on how many of those an address
   * gets. Twice the per-token budget, so an office behind one NAT running two demos side by side
   * is not throttled by its neighbour.
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_OTLP_IP_RATE_PER_MINUTE must be a whole number" })
  @Min(1, { message: "IKNOS_OTLP_IP_RATE_PER_MINUTE must be at least 1" })
  IKNOS_OTLP_IP_RATE_PER_MINUTE?: number;

  /**
   * The most days the **content** of an OTLP span — prompts, answers, a reviewer's note — is kept
   * (IKN-87 v2). Optional — 30.
   *
   * Each Officina batch states its own retention (`officina.content.retention_days`); this is the
   * ceiling on it, and `IKNOS_RETENTION_DAYS` is a second one, since content may not outlive the
   * span it belongs to. 0 keeps no content at all: spans and events are stored, the text is not.
   * The purge (`ContentPurgeService`) runs hourly and at boot.
   */
  @IsOptional()
  @IsInt({ message: "IKNOS_CONTENT_MAX_RETENTION_DAYS must be a whole number" })
  @Min(0, { message: "IKNOS_CONTENT_MAX_RETENTION_DAYS must be 0 or more" })
  @Max(3650, { message: "IKNOS_CONTENT_MAX_RETENTION_DAYS must be at most 3650" })
  IKNOS_CONTENT_MAX_RETENTION_DAYS?: number;

  /**
   * Spira, for the AI failure patterns' tickets (IKN-96) — both optional. Without a token the
   * quality screen still shows the tickets already linked, and offers no "create the ticket"
   * (the route answers 503). The URL is the site's root; the API is under `/api`.
   *
   * The token is a Spira API token (Settings → API tokens): a bearer credential that can read and
   * write every issue, so it lives in the ecosystem file and nowhere else.
   */
  @IsOptional()
  @IsString()
  IKNOS_SPIRA_URL?: string;

  /** Blank is "not configured", like the ecosystem example ships it — so no length rule here. */
  @IsOptional()
  @IsString()
  IKNOS_SPIRA_TOKEN?: string;

  /**
   * Zeus, the fleet's console: the API reports its scheduled runs and its calls to outside services
   * there (IKN-157). All optional: without the address or the token, nothing is sent. The address is
   * the full one of `cron-runs`; the other reports go to its neighbours. There is no default on
   * purpose, so that a laptop never reports.
   */
  @ValidateIf((env: EnvironmentVariables) => Boolean(env.ZEUS_INGEST_URL?.trim()))
  @IsUrl(
    { protocols: ["http", "https"], require_protocol: true, require_tld: false },
    { message: "ZEUS_INGEST_URL must be the full address of Zeus's cron-runs" },
  )
  ZEUS_INGEST_URL?: string;

  @IsOptional()
  @IsString()
  ZEUS_INGEST_TOKEN?: string;

  /** The name in Zeus's registry. Unset, the role decides: `iknos`, or `iknos-collector`. */
  @ValidateIf((env: EnvironmentVariables) => Boolean(env.ZEUS_APP_NAME?.trim()))
  @Matches(/^[a-z0-9][a-z0-9-]{0,63}$/, { message: "ZEUS_APP_NAME must be a name of Zeus's registry, like iknos" })
  ZEUS_APP_NAME?: string;
}

/** What the rest of the application injects. Nothing outside this file reads `process.env`. */
export type Config = {
  databaseUrl: string;
  redisUrl: string;
  port: number;
  logLevel: string;
  cookieSecret: string;
  retentionDays: number;
  metricRetentionDays: number;
  /** IKN-20. */
  rollupRetentionDays: number;
  /** IKN-63. Milliseconds, converted once here so no caller multiplies by a thousand. */
  scrapeIntervalMs: number;
  pm2LogGlob: string;
  /** CAR-30. `null` when unset or blank — this host's containers are not followed. */
  containerLogDir: string | null;
  /** `null` when unset — the ingestion route is then closed. */
  ingestToken: string | null;
  /** Empty means no origin restriction. */
  ingestOrigins: string[];
  /** IKN-88. `null` when unset — `GET /api/sli` then answers 503. */
  sliToken: string | null;
  /** IKN-124. `null` when unset — `/api/itinera/*` then answers 503. */
  itineraToken: string | null;
  /** IKN-154. `null` when unset or blank — `/api/castellum/services` then answers 503. */
  castellumToken: string | null;
  /** IKN-65. `IKNOS_HOST_LABEL`, else the machine's own hostname — never empty. */
  hostLabel: string;
  /** IKN-122. `central` unless `IKNOS_ROLE` says otherwise. */
  role: Role;
  /** IKN-84. `null` when set blank — no shared access log on this machine. */
  nginxSharedLog: string | null;
  /** IKN-115. Where log lines go once read: MySQL directly, or Kafka. */
  ingestTransport: IngestTransport;
  openapiEnabled: boolean;
  /** IKN-115. The brokers, never empty. */
  kafkaBrokers: string[];
  /** IKN-87. Requests per minute per OTLP token. */
  otlpTokenRatePerMinute: number;
  /** IKN-87. Requests per minute per client address on the OTLP route. */
  otlpIpRatePerMinute: number;
  /** IKN-87 v2. The cap on how many days OTLP content is kept; 0 keeps none. */
  contentMaxRetentionDays: number;
  /** IKN-96. Spira's site root, no trailing slash. */
  spiraUrl: string;
  /** IKN-96. `null` when unset — no ticket can be created. */
  spiraToken: string | null;
  /** IKN-157. The full address of Zeus's `cron-runs`. `null` when unset or blank — nothing is reported. */
  zeusIngestUrl: string | null;
  /** IKN-157. `null` when unset or blank — nothing is reported. */
  zeusIngestToken: string | null;
  /** IKN-157. The name this process reports under. */
  zeusAppName: string;
};

/**
 * Validates a plain source object and returns the typed config.
 *
 * It takes the source as an argument rather than reading `process.env` so that the tests carry
 * no global state and do not depend on each other's ordering.
 */
export function parseEnv(source: Record<string, unknown>): Config {
  // enableImplicitConversion is what turns "4310" into 4310 for the two numeric fields — and
  // turns "http" into NaN, which @IsInt then rejects by name.
  const parsed = plainToInstance<EnvironmentVariables, Record<string, unknown>>(EnvironmentVariables, source, {
    enableImplicitConversion: true,
  });

  const errors: ValidationError[] = validateSync(parsed, { skipMissingProperties: false });

  if (errors.length > 0) {
    // Every offending variable, named, in one message. A boot that reports one problem per
    // attempt costs a restart cycle per variable, which is how a five-minute deploy becomes
    // half an hour.
    const details = errors
      .map((error) => {
        // Deduplicated: a non-numeric port is NaN, which trips @IsInt, @Min and @Max at once
        // and would otherwise print the same sentence three times.
        const messages = [...new Set(Object.values(error.constraints ?? {}))];
        return `  ${error.property}: ${messages.join(", ")}`;
      })
      .join("\n");
    throw new Error(`Invalid environment.\n${details}\n\nSee nest-api/.env.example.`);
  }

  const role = parsed.IKNOS_ROLE ?? ROLE.central;

  return {
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    port: parsed.IKNOS_PORT,
    logLevel: parsed.IKNOS_LOG_LEVEL,
    cookieSecret: parsed.IKNOS_COOKIE_SECRET,
    retentionDays: parsed.IKNOS_RETENTION_DAYS,
    metricRetentionDays: parsed.IKNOS_METRIC_RETENTION_DAYS ?? 3,
    rollupRetentionDays: parsed.IKNOS_ROLLUP_RETENTION_DAYS ?? DEFAULT_ROLLUP_RETENTION_DAYS,
    scrapeIntervalMs: (parsed.IKNOS_SCRAPE_INTERVAL_SECONDS ?? DEFAULT_SCRAPE_INTERVAL_SECONDS) * 1000,
    pm2LogGlob: parsed.IKNOS_PM2_LOG_GLOB,
    containerLogDir: parsed.IKNOS_CONTAINER_LOG_DIR?.trim() || null,
    ingestToken: parsed.IKNOS_INGEST_TOKEN ?? null,
    ingestOrigins: (parsed.IKNOS_INGEST_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ""),
    sliToken: parsed.IKNOS_SLI_TOKEN ?? null,
    itineraToken: parsed.IKNOS_ITINERA_TOKEN ?? null,
    castellumToken: parsed.IKNOS_CASTELLUM_TOKEN?.trim() || null,
    // `||`, not `??`: a label set to blank is a mistake in a config file, not a request for no name.
    hostLabel: parsed.IKNOS_HOST_LABEL?.trim() || hostname(),
    role,
    nginxSharedLog: sharedLog(parsed.IKNOS_NGINX_SHARED_LOG),
    ingestTransport: parsed.IKNOS_INGEST_TRANSPORT ?? INGEST_TRANSPORT.direct,
    openapiEnabled: parsed.IKNOS_OPENAPI_ENABLED !== "false",
    kafkaBrokers: brokers(parsed.IKNOS_KAFKA_BROKERS),
    otlpTokenRatePerMinute: parsed.IKNOS_OTLP_TOKEN_RATE_PER_MINUTE ?? DEFAULT_OTLP_TOKEN_RATE_PER_MINUTE,
    otlpIpRatePerMinute: parsed.IKNOS_OTLP_IP_RATE_PER_MINUTE ?? DEFAULT_OTLP_IP_RATE_PER_MINUTE,
    contentMaxRetentionDays: parsed.IKNOS_CONTENT_MAX_RETENTION_DAYS ?? DEFAULT_CONTENT_MAX_RETENTION_DAYS,
    spiraUrl: (parsed.IKNOS_SPIRA_URL?.trim() || DEFAULT_SPIRA_URL).replace(/\/+$/, ""),
    // `||`: a token set to blank is "not configured", like the SLI token.
    spiraToken: parsed.IKNOS_SPIRA_TOKEN?.trim() || null,
    zeusIngestUrl: parsed.ZEUS_INGEST_URL?.trim() || null,
    zeusIngestToken: parsed.ZEUS_INGEST_TOKEN?.trim() || null,
    zeusAppName: parsed.ZEUS_APP_NAME?.trim() || ZEUS_NAME[role],
  };
}

/** `ConfigModule.forRoot({ validate })`. Boot fails here, before anything opens a socket. */
export function validate(source: Record<string, unknown>): Record<string, unknown> {
  parseEnv(source);
  return source;
}

/** ks-b's, unless the configuration names another file or none. */
const sharedLog = (raw: string | undefined) => {
  if (raw === undefined) return "/var/log/nginx/access.log";
  return raw.trim() === "" ? null : raw.trim();
};

/** The configured brokers, or the one on loopback when unset or blank. */
function brokers(value: string | undefined): string[] {
  const list = (value ?? "")
    .split(",")
    .map((broker) => broker.trim())
    .filter((broker) => broker !== "");
  return list.length > 0 ? list : [DEFAULT_KAFKA_BROKER];
}
