/**
 * PM2 config for the Iknos API — TEMPLATE.
 *
 * Copy to `ecosystem.config.js`, fill in the secrets, and keep that copy out of git (it is in
 * .gitignore, same rule as the rest of the fleet).
 *
 * **This file is the production environment.** There is no `.env` on ks-b: pm2 injects
 * `env_production` into the process before Nest starts, and `nest-api/.env` is a development
 * convenience that never leaves the laptop. `deploy-api.sh` also reads `DATABASE_URL` out of the
 * copy on the server to run `prisma migrate deploy`, so this is the single place production
 * credentials live.
 *
 * Keep it in sync with `src/config/env.validation.ts`, which refuses to boot on a missing or
 * malformed value and names every offender at once.
 *
 * Port 6900, block 6900–6999, reserved in Zeus's registry. `iknos-api` is the pm2 name that
 * registry row expects — renaming it here breaks the health probe and the deploy report.
 */
const prodConfig = {
  // The database user's rights stop at the iknos schema. @127.0.0.1 and not @localhost: MySQL
  // treats those as different accounts, and this URL connects over TCP.
  DATABASE_URL: "mysql://iknos:PASSWORD@127.0.0.1:3306/iknos",

  // Shared with every other app on the box, which is why every key Iknos writes is namespaced
  // `iknos:`.
  REDIS_URL: "redis://127.0.0.1:6379",

  // 6900 on ks-b, 4310 in development. Keeping them equal would buy nothing.
  IKNOS_PORT: "6900",

  IKNOS_LOG_LEVEL: "info",

  // openssl rand -base64 48
  //
  // Signs `iknos.sid`. Changing it invalidates every live session, which is the correct behaviour
  // and worth knowing before doing it casually.
  IKNOS_COOKIE_SECRET: "CHANGE-ME",

  // Days of logs kept. Retention drops whole daily partitions, so one is the floor — zero would
  // drop the partition currently being written to.
  IKNOS_RETENTION_DAYS: "14",

  // Days of raw metric, probe and machine samples kept. Its own knob and not the logs': raw
  // metrics run to well over a million rows a day per scraped service, and shortening their window
  // must never shorten the log window with it. It is also what decides, per request, whether a
  // range is answered from `metric_sample` or from `metric_rollup` (IKN-13) — so widening it moves
  // that boundary as well as the retention it names. Defaults to 3 when unset.
  IKNOS_METRIC_RETENTION_DAYS: "3",

  // Seconds between two scrapes of every /metrics (IKN-63). 30 when unset, 5–60 accepted. The
  // charts' finest grid is a minute, so 30 keeps two readings in each; it was a hard-coded 15,
  // which wrote twice the rows for samples no chart could tell apart.
  IKNOS_SCRAPE_INTERVAL_SECONDS: "30",

  // Days of hourly metric rollups kept (IKN-20). 90 when unset — ~550 MB on ks-b; a year would be
  // ~2.2 GB. It holds the long history the three raw days cannot.
  IKNOS_ROLLUP_RETENTION_DAYS: "90",

  // What the collector tails. PM2 writes every app's stdout and stderr here, which is the whole
  // reason Iknos needs no agent installed anywhere.
  IKNOS_PM2_LOG_GLOB: "/home/debian/.pm2/logs/*.log",

  // Where the logs of the host's Compose containers are copied, then read (CAR-30). On ks-5-canada only:
  // unset, `docker` is never called.
  IKNOS_CONTAINER_LOG_DIR: "/var/www/iknos/container-logs",

  // --- Explicit HTTP ingestion (IKN-29) ---------------------------------------------------
  //
  // The only two optional variables in this file. Without a token, POST /api/ingest answers 503
  // and the rest of the API boots normally — deliberately, so that pulling this feature onto an
  // existing deployment never turns into an API that refuses to start.
  //
  // The token travels inside a JavaScript bundle and is therefore NOT a secret: it names a
  // sender, like Sentry's DSN key. The registry lookup, the origin list and the rate limit are
  // what hold. Rotating it is harmless — the worst case is a front that stops reporting until
  // it is redeployed.
  //
  // openssl rand -base64 24
  IKNOS_INGEST_TOKEN: "",

  // Comma-separated, e.g. "https://iknos.1991computer.com,https://pfa.1991computer.com".
  // Checked only against requests that carried an Origin, so an empty value still admits curl
  // and server-side senders.
  IKNOS_INGEST_ORIGINS: "",

  // GET /api/sli — Zeus's post-deploy verification reads error rate and latency here (IKN-88).
  // A real secret, unlike the ingest token: it never leaves ks-b. Empty, the route answers 503.
  //
  // openssl rand -base64 24
  IKNOS_SLI_TOKEN: "",
  // IKN-124: Itinera's bearer on /api/itinera/*, the same value as IKNOS_READ_TOKEN in Itinera's file.
  IKNOS_ITINERA_TOKEN: "",
  // IKN-154: Castellum's bearer on GET /api/castellum/services. Empty, the route answers 503.
  IKNOS_CASTELLUM_TOKEN: "",

  // The name the host badge shows, and the scope the disk alert opens under (IKN-65). Optional —
  // the machine's own hostname when unset — and set here because the box is called ks-b by the
  // people reading the badge, whatever `hostname` happens to print.
  IKNOS_HOST_LABEL: "ks-5-canada",

  // IKN-122. `central` (this file, on ks-5-canada) or `collector` (ecosystem.collector.example.js,
  // on ks-b). Every row a host's collector writes carries its IKNOS_HOST_LABEL.
  IKNOS_ROLE: "central",

  // IKN-115 (ADR 0001 §9). `direct` until M5 is switched on: then `kafka`, the central host first,
  // the collectors after; back to `direct` in the reverse order. A change is a reload with
  // --update-env, not a deploy. The broker is 127.0.0.1:6902 on both hosts (ks-b: iknos-tunnel).
  IKNOS_INGEST_TRANSPORT: "direct",
  // IKN-120. The OpenAPI document at /api/docs-json, read by Itinera (no UI, IKN-123); on unless "false".
  IKNOS_OPENAPI_ENABLED: "true",

  // Deploy reports to Zeus, read by Operon's deploy from this file (IKN-122): Zeus is on ks-b, so
  // its public URL, which lets ks-5-canada through (ZEU-141). The token is Zeus's own
  // ZEUS_INGEST_TOKEN; the API reads it too, for its own reports just below.
  ZEUS_DEPLOY_INGEST_URL: "https://zeus.1991computer.com/api/deploy-reports",
  ZEUS_INGEST_TOKEN: "CHANGE-ME",
  // IKN-157 — what the API itself reports: each run of its crons, and its calls to ipwho.is and Spira.
  // The full address of cron-runs; the other reports go to its neighbours. Without it or the token,
  // nothing is sent. The name is the one in Zeus's registry.
  ZEUS_INGEST_URL: "https://zeus.1991computer.com/api/cron-runs",
  ZEUS_APP_NAME: "iknos",

  // OTLP trace ingestion (IKN-87) — both optional, shown at their defaults. Requests a minute per
  // write token, and per client address whatever token it presents. The tokens themselves are
  // rows in `ingest_token`, made with `pnpm token:create` — never variables.
  IKNOS_OTLP_TOKEN_RATE_PER_MINUTE: 120,
  IKNOS_OTLP_IP_RATE_PER_MINUTE: 240,
  // IKN-87 v2 — optional. The most days OTLP span content (prompts, answers, notes) is kept, under
  // each batch's own stated retention and never past IKNOS_RETENTION_DAYS. 0 keeps none.
  IKNOS_CONTENT_MAX_RETENTION_DAYS: 30,

  // IKN-96 — optional. A Spira API token (Spira → Settings → API tokens), so the AI quality screen
  // can file a failure pattern as a ticket. Blank: linked tickets still show, none can be created.
  // IKNOS_SPIRA_URL defaults to https://spira.1991computer.com.
  IKNOS_SPIRA_TOKEN: "",
};

module.exports = {
  apps: [
    {
      name: "iknos-api",
      cwd: "/var/www/iknos/nest-api",
      script: "dist/src/main.js",
      instances: 1,
      exec_mode: "fork",
      // A reload lets the requests in flight finish (IKN-80): the live tails end, Nest drains on
      // SIGINT, the ingest writer flushes, then Redis and Prisma close. PM2 waits up to this long
      // before SIGKILL (default 1.6 s).
      kill_timeout: 15000,
      env_production: {
        NODE_ENV: "production",
        ...prodConfig,
      },
    },
  ],
};
