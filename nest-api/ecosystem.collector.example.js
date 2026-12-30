/**
 * PM2 config for a collector host's Iknos (IKN-122) — TEMPLATE, for ks-b.
 *
 * Copy to /var/www/iknos/ecosystem.config.js on ks-b (chmod 600, out of git). The same build as the
 * central API, with IKNOS_ROLE=collector: it tails ks-b's pm2 and nginx logs, scrapes and probes the
 * services registered with `host = 'ks-b'`, samples the machine, and writes it all into the central
 * MySQL on ks-5-canada. Lines reach the central live tail through the central Redis.
 *
 * Both are reached through `iknos-tunnel` (below): an SSH tunnel to ks-5 whose key may forward to
 * 127.0.0.1:3306, 127.0.0.1:6379 and 127.0.0.1:6902 (Kafka) there and do nothing else (`restrict,port-forwarding,
 * permitopen=…` in ks-5's authorized_keys). Local ports 3307 and 6380: ks-b's own MySQL and Redis
 * keep 3306 and 6379.
 */
const prodConfig = {
  DATABASE_URL: "mysql://iknos:PASSWORD@127.0.0.1:3307/iknos",
  REDIS_URL: "redis://127.0.0.1:6380",

  IKNOS_ROLE: "collector",
  IKNOS_HOST_LABEL: "ks-b",

  // IKN-115 (ADR 0001 §9). `direct` until M5 is switched on: then `kafka`, the central host first,
  // the collectors after; back to `direct` in the reverse order. A change is a reload with
  // --update-env, not a deploy. The broker is 127.0.0.1:6902 on both hosts (ks-b: iknos-tunnel).
  IKNOS_INGEST_TRANSPORT: "direct",

  // Loopback only: `/health`, for the deploy. 6901, inside Iknos's 6900–6999 block.
  IKNOS_PORT: "6901",
  IKNOS_LOG_LEVEL: "info",
  IKNOS_PM2_LOG_GLOB: "/home/debian/.pm2/logs/*.log",
  IKNOS_SCRAPE_INTERVAL_SECONDS: "30",

  // Unused by a collector, required by the boot's validation. Any 64 characters.
  IKNOS_COOKIE_SECRET: "CHANGE-ME-openssl-rand-base64-48",
  IKNOS_RETENTION_DAYS: "14",

  // No ZEUS_* here (IKN-157): a collector runs no cron and calls no outside service, so it has nothing
  // to report. If it ever does, its name in Zeus is `iknos-collector`, which IKNOS_ROLE already gives.
};

module.exports = {
  apps: [
    {
      name: "iknos-collector",
      cwd: "/var/www/iknos/nest-api",
      script: "dist/src/main.js",
      instances: 1,
      exec_mode: "fork",
      kill_timeout: 15000,
      env_production: { NODE_ENV: "production", ...prodConfig },
    },
    {
      // The way to ks-5's MySQL and Redis. Restarted by pm2 when the link drops; the collector's
      // writer keeps its queue (bounded) meanwhile, and the tailer resumes from the stored offsets.
      name: "iknos-tunnel",
      script: "/usr/bin/ssh",
      args: [
        "-N",
        "-i",
        "/home/debian/.ssh/iknos-tunnel",
        "-o",
        "ServerAliveInterval=15",
        "-o",
        "ServerAliveCountMax=3",
        "-o",
        "ExitOnForwardFailure=yes",
        "-L",
        "127.0.0.1:3307:127.0.0.1:3306",
        "-L",
        "127.0.0.1:6380:127.0.0.1:6379",
        // Kafka on ks-5 (IKN-114): same port on both ends, so the broker's advertised 127.0.0.1:6902
        // is right here too. Needs permitopen="127.0.0.1:6902" on the key in ks-5's authorized_keys.
        "-L",
        "127.0.0.1:6902:127.0.0.1:6902",
        "debian@144.217.76.49",
      ],
      interpreter: "none",
      autorestart: true,
      restart_delay: 5000,
    },
  ],
};
