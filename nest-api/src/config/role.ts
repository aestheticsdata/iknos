/**
 * What one Iknos process does (IKN-122).
 *
 * `central` is the whole application: the API, the front's data, the partitions, the alerts and
 * the collector of its own host. `collector` runs on every other host: it tails that host's pm2 and
 * nginx files, scrapes and probes that host's services and samples the machine, writes into the
 * central database (over an SSH tunnel) and relays its lines to the central live tail through
 * Redis. It serves `/health` and nothing else.
 */
export const ROLE = {
  central: "central",
  collector: "collector",
} as const;

/**
 * The host every row written before IKN-122 belongs to, and the migration's column default: a row
 * or an offset that names no host is ks-b's.
 */
export const DEFAULT_HOST = "ks-b";
