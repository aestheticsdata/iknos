# Deploying Iknos

Nothing here deploys an application yet, because there is no application yet. What is deployed is
a **static mock** of the service view, so the design has a URL and can be argued with in a browser
instead of in a design tool.

<https://iknos.1991computer.com>

```bash
./deploy/deploy-mock.sh
```

Edit `mock/index.html`, run that, refresh. The vhost sends `Cache-Control: no-store` for exactly
this reason.

## Ports

Both slots were the last free entries in Zeus's registry, and both were verified genuinely free on
`ks-b` with `ss -ltn` before being taken — the registry records intent, not what is listening.

| | Port | pm2 name | state |
|---|---|---|---|
| front | `3006` | `iknos-front` | reserved, nothing listening |
| api | `6900` (block `6900–6999`) | `iknos-api` | reserved, nothing listening |

**Registered in Zeus on 2026-08-15.** Both rows read *not running*, in red — that is the correct
state, not a defect to chase: the ports are reserved, nothing is listening yet. `IKN-4` turns them
green.

Registration also makes the registry the contract, so the deploy has to match it or the dashboard
shows drift: `6900` **exactly** (Zeus flags any api whose port is not a multiple of 100), `3006`,
the two pm2 names above, and `/health` **outside** `/api`. Zeus probes the front root with
`redirect: "manual"`, so a 307 there counts as up.

The registered `ecosystemPath` of `/var/www/iknos/ecosystem.config.js` is correct and needs no
change. Every sibling has exactly one such file at its application root, `chmod 600`, and it
declares the **API only** — `/var/www/zeus/ecosystem.config.js` names `zeus-nest-api` and nothing
else. The front is not in an ecosystem file at all: `zeus-front` is `next start -p 3003 -H
127.0.0.1` run with `cwd=/var/www/zeus/public_html`, and spira and trekker are identical bar the
port.

## What the box will look like

Read off ks-b, not invented. Every sibling has this, and Iknos gets the same:

```
/var/www/iknos/
  nest-api/              live API — the api process's cwd
  nest-api-releases/     timestamped releases
  nest-api.bak/          the previous release, kept for rollback
  public_html/           live front — the front process's cwd (today: the mock)
  public_html.bak/
  deploy-logs/
  ecosystem.config.js    chmod 600, secrets, declares iknos-api
```

Rollback is a directory swap, which is why `.bak` is a sibling of the live directory rather than a
tarball somewhere: the deploy script moves the live copy aside before moving the new release in,
and on any failure after that point it moves it straight back and reloads. Nothing to unpack, and
the previous version is always one `mv` away.

**Today only `public_html` exists**, holding the mock. The deploy script creates the rest on its
first run — and `public_html` is not removed when the mock goes, it is where the front deploys.

⚠️ **No `dbName` recorded yet**, because there is no schema until the first Prisma migration
(`IKN-3`). Until it is set from Zeus's `/backups` page, **Iknos is excluded from the nightly
database dumps** — a live instance with no backup is a worse state than no instance, so this is a
step of the first deploy, not a follow-up.

One side effect worth knowing: Zeus rejects a deploy report from an unregistered app with a 400, so
`deploy/deploy.sh` can report its deploys from the first run.

## The machines (IKN-122, since 2026-12-15)

Iknos reads the host it runs on, so since the fleet spans two servers it runs on both:

| Host | Process | Port | Role |
|---|---|---|---|
| `ks-5-canada` (144.217.76.49) | `iknos-api`, `iknos-front` | 6900, 3006 | **central**: the API, the console, MySQL 8.4 and Redis, the partitions, alerts and purges, and the collector of ks-5 (Photophore, Tomos, itself) |
| `ks-b` (51.75.118.52) | `iknos-collector`, `iknos-tunnel` | 6901 | **collector**: ks-b's pm2 and nginx logs, its scrapes and probes, its machine samples |

`IKNOS_ROLE` picks the role, `IKNOS_HOST_LABEL` names the host; every `host_sample`,
`process_sample` and `ingest_offset` row carries it, and `service.host` says which host's collector
scrapes, probes and reads the nginx files of a service. A service moving host is an
`UPDATE service SET host = …` (the seed sets new rows).

The collector writes into ks-5's MySQL and publishes its committed lines on the Redis channel
`iknos:log-relay`, which the central process puts on its live tail. Both go through `iknos-tunnel`,
a pm2-run `ssh -N` from ks-b with the key `~/.ssh/iknos-tunnel`, which ks-5's `authorized_keys`
restricts to forwarding 127.0.0.1:3306 and 127.0.0.1:6379 (`restrict,port-forwarding,permitopen=…`).
ks-b sees them as 3307 and 6380. Template: `nest-api/ecosystem.collector.example.js`.

Zeus stays on ks-b and reads `/api/sli` over the public URL (`ZEUS_IKNOS_SLI_URL`); the vhost lets
ks-b's addresses through and nobody else. Deploy reports reach Zeus from ks-5 over its public ingest
URL, with `ZEUS_DEPLOY_INGEST_URL` and `ZEUS_INGEST_TOKEN` in ks-5's ecosystem file.

**Backups:** none since 2026-12-24, by choice (Zeus ZEU-161): Iknos is not critical, and its three-hourly
dump was switched off and its scripts removed. Adding it to the fleet's backups is a job in Zeus's plan, not
a script here: see Zeus's `docs/backups.md`. The last dumps made before that are in `~/iknosbackupdb` on
ks-5-canada and on memosyne.

### The move (2026-12-15)

Certificate on ks-5 (`certbot certonly --webroot -w /var/www/letsencrypt`); MySQL 8.4 LTS from
repo.mysql.com (`/etc/mysql/mysql.conf.d/zz-iknos.cnf`: loopback, 4G buffer pool, no binlog) and
Redis from Debian; ks-b frozen (`pm2 stop`), `mysqldump --single-transaction` piped into ks-5 (every
table's row count equal); the IKN-122 release migrated and started on ks-5; the vhost installed;
ks-b's `iknos-api` and `iknos-front` replaced by the collector and the tunnel. The collector resumed
from ks-b's stored offsets, so the lines written during the freeze were read, not lost.

## The machine (until 2026-12-15)

`ks-b` — `51.75.118.52`, reached as `ssh ks-b`. Runs every app in the fleet under pm2 behind one
nginx. Iknos will eventually read its PM2 logs, which is why it lives on the same box rather than
somewhere tidier.

## What is already set up

Done on 2026-08-15, one-time:

- `/var/www/iknos/public_html`, owned by `debian`
- its own certificate — `sudo certbot certonly --webroot -w /var/www/letsencrypt -d iknos.1991computer.com`,
  expires 2026-11-13 and renews on certbot's own timer. Separate from the shared `1991computer.com`
  certificate, same reasoning as zeus and trekker: a renewal for one site should not put the others
  in the blast radius.
- `/etc/nginx/conf.d/iknos.conf`, from [`deploy/nginx/iknos.conf`](deploy/nginx/iknos.conf)

DNS already resolved before any of this — `iknos.1991computer.com` → `51.75.118.52`.

## Installing a vhost change

The file in this repo is the source; the copy on `ks-b` is a copy. Never edit the server one.

```bash
scp deploy/nginx/iknos.conf ks-b:/tmp/iknos.conf
ssh ks-b 'sudo cp /tmp/iknos.conf /etc/nginx/conf.d/iknos.conf && sudo nginx -t'
ssh ks-b 'sudo systemctl reload nginx'
```

**Run `nginx -t` before the reload, always, and read its output.** One nginx serves nine sites here;
a bad file in `conf.d/` is everyone's problem, not just Iknos'. `nginx -t` currently emits two
`conflicting server name ""` warnings — those come from `minimal-certbot.conf`, predate Iknos, and
are not a signal about your change.

## Leaving the mock phase

`location /` in the vhost currently serves static files. When `iknos-front` starts listening on 3006,
the switch is two marked edits in that file: delete the block between the `MOCK PHASE` banners, and
uncomment the proxy blocks below it. The SSE block for `/api/logs/stream` is already written with
`proxy_buffering off` — the backend design calls that "the one everyone forgets", so it was written
before the route existed rather than after the first silent bug.

Then retire `deploy/deploy-mock.sh` and `mock/`, and pick up `IKN-4` for the real deploy scripts:
rsync to a timestamped release directory, atomic switch, automatic rollback, deploy changelog — the
shape pfa, zeus and trekker already share.

## Kafka (IKN-114, ADR 0001)

The broker that M5 (IKN-112) puts between reading and storing. Why it runs on ks-5-canada and under
systemd, and what it guarantees, is in [ADR 0001](docs/adr/0001-kafka-between-ingestion-and-storage.md).
Until `IKNOS_INGEST_TRANSPORT=kafka` is set somewhere, nothing produces to it: Iknos's own path is
unchanged.

| | |
|---|---|
| Host | `ks-5-canada`, systemd unit `kafka` (user `kafka`), Kafka 4.4.0 from the Apache tarball, OpenJDK 21 |
| Ports | `6902` clients, `6903` controller, both loopback only, inside Iknos's `6900` block |
| Files | `/opt/kafka/current` (link to the release), `/etc/kafka/server.properties`, data `/var/lib/kafka/data`, logs `/var/log/kafka` |
| Heap | `-Xms512m -Xmx1g`; ~440 MB RSS idle on the day it was installed |
| Topics | `iknos.logs.v1` (6 partitions), `iknos.logs.dlq.v1` (1), 72 h and 1 GiB per partition |
| From ks-b | `iknos-tunnel` forwards `127.0.0.1:6902` to ks-5's; the tunnel key's `permitopen` allows it |

Everything is in `deploy/kafka/`: `server.properties`, `kafka.service`, `versions.sh` (the
release), `install.sh`, `topics.sh`, `dev.sh`.

**Install or upgrade.** Change `KAFKA_VERSION` in `versions.sh` for an upgrade, then:

```bash
scp -r deploy/kafka ks-5-canada:/tmp/ && ssh ks-5-canada 'sudo bash /tmp/kafka/install.sh'
```

Idempotent. It installs Java if missing, unpacks a new release beside the old one and moves the
`current` link, formats storage **only if it was never formatted**, restarts the unit and
re-asserts the topics. The previous release stays in `/opt/kafka` as the rollback: point
`current` back at it and `systemctl restart kafka`.

**Start, stop, look.**

```bash
ssh ks-5-canada 'sudo systemctl status kafka'      # start | stop | restart
ssh ks-5-canada 'journalctl -u kafka -n 100; tail -n 100 /var/log/kafka/server.log'
ssh ks-5-canada '/opt/kafka/current/bin/kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:6902 --describe --all-groups'
```

A stop is a controlled shutdown (SIGTERM, up to 120 s). `Restart=on-failure` brings the broker back
after a crash: killed with `-9` on 2026-12-17, back within 25 s with its topics.

**Wipe** (every record in every topic, and the consumer groups' offsets):

```bash
ssh ks-5-canada 'sudo systemctl stop kafka && sudo rm -rf /var/lib/kafka/data/* && sudo bash /tmp/kafka/install.sh'
```

The file offsets in `ingest_offset` survive this, so producers resume where they were. What was in
the topic and not yet in MySQL is lost: drain first (consumer lag 0) if that matters.

**Locally.** `pnpm --dir nest-api kafka:dev` starts the same release, with the same config and
topics, under `.kafka/` (git-ignored). It needs a JRE (`brew install openjdk@21`). Ctrl-C stops it;
`rm -rf .kafka` wipes it. No Docker.

**Rebuild the issues from the topic** (IKN-118, ADR §11). This applies only when the central host runs on `kafka`;
on `direct` the route answers 409. It empties `issue`, `issue_event` and `grouped_event`, triage
included, and regroups the last 72 h under the current fingerprint rules:

```bash
ssh ks-5-canada 'cd /var/www/iknos/nest-api && IKNOS_PORT=6900 pnpm issues:rebuild'
```

Its progress is the grouper's lag on `/metrics` (`iknos_kafka_grouper_lag_messages`) falling to 0.

## nginx access logs (IKN-16)

Three things on the box, none of them in this repository, and all three failing **silently** when
missed: the reporter swallows its own failures by design, and a tailer whose file does not exist
simply has nothing to say.

### 1. nginx says which site each line is for (IKN-84)

A site reaches Iknos by one of two doors.

**The shared log, the default.** Every vhost without an `access_log` of its own writes to
`/var/log/nginx/access.log` in the global `main` format. That format ends on `"$host"`, so each
line names its site. In `/etc/nginx/nginx.conf`, inside `http`:

```
log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                  '$status $body_bytes_sent "$http_referer" '
                  '"$http_user_agent" "$http_x_forwarded_for" '
                  '$request_time "$upstream_status" "$host"';
```

The start of the line is still `combined`, so nothing that already read the file has to change.
`"$host"` came with IKN-84 and stays the **last** field. `$request_time "$upstream_status"` came with
IKN-88, deliberately *before* it: the request time is the latency Zeus's post-deploy verification
reads through `GET /api/sli`, and the upstream status tells a 502 nginx wrote because the app was down
from one the app sent. A line without the two (written before the switch, or by a vhost on
`combined`) still parses, with no duration. Iknos files each line under the service whose `hosts` lists that domain
(space-separated, as in `server_name`) and drops lines no row claims. **A new site is one
`hosts` value on its row** — nothing in its own repository, nothing in its vhost. The collector
reads the file from `IKNOS_NGINX_SHARED_LOG`, which defaults to that path.

**A file of its own.** A vhost that declares `access_log` (bots, fiducia, folio, iknos, zeus)
writes there and never to the shared file, so nothing is counted twice. Its row names the file in
`logGlob`, character for character. Since IKN-88 those declarations name the `main` format
(`access_log /var/log/nginx/iknos.access.log main;`) rather than `combined`, or their requests have
no duration and Zeus cannot judge their latency after a deploy.

Either way, check and reload:

```bash
ssh debian@ks-b 'sudo nginx -t && sudo systemctl reload nginx'
```

`nginx.conf` is not in this repository. If the box is rebuilt, the `"$host"` field is the one line to
put back.

### 2. The API's user reads it through the `adm` group

Files under `/var/log/nginx/` belong to `root:adm`. The pm2 user needs to be in `adm` — a
read-only grant on log files, not a sudo rule and not a root process. Zeus needed the same and
documents it; if it was done for Zeus it is already done for Iknos, since both run as the same
user.

Check rather than assume:

```bash
ssh debian@ks-b 'sudo -u debian head -c 200 /var/log/nginx/1991computer.access.log && echo "  ← readable"'
```

If it is not, `sudo usermod -aG adm debian` and then **restart** the API — group membership is
read at process start, so a reload is not enough.

### 3. The origin is allowed to post browser errors

`IKNOS_INGEST_ORIGINS` in `nest-api/ecosystem.config.js` gains the site, comma-separated, each
entry a bare scheme and host with no trailing slash:

```js
IKNOS_INGEST_ORIGINS: "https://1991computer.com",
```

Environment changes need `--update-env`; a plain reload keeps the old environment:

```bash
ssh debian@ks-b 'cd /var/www/iknos && pm2 reload ecosystem.config.js --update-env'
```

### Order matters

For a `logGlob` row: seed it **after** the vhost is writing its file. Seeded first, the collector
spends the gap stat-ing a path that does not exist — the same ordering trap `seed.ts` already warns
about for worldweathr's two rows. A `hosts` row has no such order: a domain that sends no lines yet
simply has none.

The seed's upsert leaves existing rows alone, so on ks-b a new `hosts` or `logGlob` value is an
`UPDATE service SET …` by hand, as worldweathr's health URL was.

### A new row reaches production by hand

No deploy runs the seed: a row merged into `nest-api/prisma/seed.ts` is not in the registry yet. Once the release is out, on
ks-5-canada, which holds the database of both hosts:

```bash
cd /var/www/iknos/nest-api
export DATABASE_URL=$(node -p "require('/var/www/iknos/ecosystem.config.js').apps.find(a => a.name === 'iknos-api').env_production.DATABASE_URL")
pnpm seed
```

It adds the missing rows and leaves the others alone, but **removes every row `seed.ts` does not have**. The collectors read
the registry at each cycle, so nothing is restarted.

### What this can and cannot see

- **The live file only.** logrotate's gzipped generations are out of scope: a tailer follows
  forward, and history from before it started is not its subject.
- **Access logs, not error logs.** `error_log` on ks-b is global rather than per-vhost, so
  per-site attribution would need a second and less pleasant prerequisite. A follow-up under
  IKN-28.
- **No `duration_ms`.** `combined` has no `$request_time`, so that column stays null for these
  rows and the Signals p95 is unaffected by them.
- **The same 14-day window as everything else.** `log_entry` is day-partitioned and dropped
  wholesale by `IKNOS_RETENTION_DAYS`; these rows cannot have a shorter one without a separate
  table.

## Container logs (CAR-30)

On a host where Docker runs applications, `IKNOS_CONTAINER_LOG_DIR` names a folder. Iknos follows every container of a
Compose project (`docker logs --follow`) and copies what it says there, as `<project>-<service>-out.log` and
`-error.log`, then reads those files like PM2's. The service's name in the registry is `<project>-<service>`.

- On ks-5-canada: `/var/www/iknos/container-logs`, in `/var/www/iknos/ecosystem.config.js`. After a change:
  `pm2 reload ecosystem.config.js --update-env`. ks-b runs no container: leave it unset there.
- Iknos's user must be able to run `docker`. `debian` is, on ks-5-canada, for Operon.
- A new container is found within five seconds. `cursors.json` says where each one was read to, so a restart of Iknos
  loses nothing. Deleting the folder is safe: the last ten minutes are read again.
- A file of more than 20 MB becomes `.log.1`, and the previous `.log.1` goes.

## OTLP traces from the Officina apps (IKN-87)

`POST /api/otlp/v1/traces` takes OTLP/HTTP JSON traces from Opifex, Vidar, Auscult, Groma and
Auspex. Nothing changes in nginx: `location /api/` already proxies the route, and its default
`client_max_body_size` of 1 MB is the same ceiling the API enforces. The steps below are one-time.

### 1. Deploy — the migration runs by itself

`./nest-api/deploy-api.sh` applies `20261112120000_otlp_traces` between the build and the reload,
like every migration. It is purely additive: two new tables, `ingest_token` and `span`, nothing
existing altered. `span` is created with only `p_future`; the partition pass at boot carves the
daily window out of it, so check the boot line once:

```bash
ssh debian@ks-b 'pm2 logs iknos-api --lines 200 --nostream | grep "partition maintenance" | tail -1'
```

It should list `span` among the tables with partitions created.

Two optional variables, shown at their defaults, may go in `env_production` (with
`pm2 reload ecosystem.config.js --update-env`):

```js
IKNOS_OTLP_TOKEN_RATE_PER_MINUTE: 120, // per write token
IKNOS_OTLP_IP_RATE_PER_MINUTE: 240,    // per client address, whatever token it presents
```

### 1b. Events and content (IKN-87 v2)

`20261113120000_otlp_events_content` follows, again additive: `span_event` (day-partitioned like
`span`, in the same partition pass — the boot line should list it too), `span_content` (not
partitioned; purged by `expires_at`), and two nullable columns on `span` (`content_until`,
`content_days`, an instant ALTER). A rolled-back release ignores all three.

Content (prompts, answers, notes, status messages) is kept for the retention each batch states,
capped by one more optional variable:

```js
IKNOS_CONTENT_MAX_RETENTION_DAYS: 30, // 0 keeps no content at all; never past IKNOS_RETENTION_DAYS
```

The purge runs hourly at `:17` and once at boot, deleting expired rows 5 000 at a time (at most
500 000 a pass). Each pass logs one line:

```bash
ssh debian@ks-b 'pm2 logs iknos-api --lines 2000 --nostream | grep "span content purge" | tail -3'
```

`deleted` is the rows removed. Content past its `expires_at` is never served even before the
purge reaches it.

### 2. One token per app, with its origin

On ks-b, from the API's directory — the script finds the production `DATABASE_URL` in the
ecosystem file the way `seed:user` does:

```bash
ssh debian@ks-b
cd /var/www/iknos/nest-api
pnpm token:create opifex-front  --origin https://opifex.1991computer.com  --label "opifex prod"
pnpm token:create vidar-front   --origin https://vidar.1991computer.com   --label "vidar prod"
pnpm token:create auscult-front --origin https://auscult.1991computer.com --label "auscult prod"
pnpm token:create groma-front   --origin https://groma.1991computer.com   --label "groma prod"
pnpm token:create auspex-front  --origin https://auspex.1991computer.com  --label "auspex prod"
pnpm token:create hodos-front   --origin https://hodos.1991computer.com   --label "hodos prod"
```

Each prints its token **once**; only the SHA-256 is stored, so write it right away where the app's
pm2 file reads it: `/var/www/<app>/telemetry-token` on ks-b, alone, `chmod 600` (the Officina
monorepo's DEPLOY.md, "AI telemetry"). Only apps whose level is not `off` need one. A lost token is replaced, not recovered. The service must already be a
row in `service` (all five are, from `prisma/seed.ts`). An origin is the bare scheme and host,
exactly as a browser sends it — no path, no trailing slash; the script refuses anything else.
Add a second `--origin` for a staging host or `http://localhost:<port>` if the same token should
work there.

A token writes spans for its one service and nothing else: it is not a session, opens no read
route, and the payload's `service.name` is ignored.

### 3. Check one, end to end

```bash
TOKEN=ikt_...   # the one just printed
NOW=$(date +%s)000000000
curl -sS https://iknos.1991computer.com/api/otlp/v1/traces \
  -H 'Content-Type: application/json' -H "X-Iknos-Token: $TOKEN" \
  -d '{"resourceSpans":[{"scopeSpans":[{"spans":[{"traceId":"'$(openssl rand -hex 16)'","spanId":"'$(openssl rand -hex 8)'","name":"deploy.check","startTimeUnixNano":"'$NOW'","endTimeUnixNano":"'$NOW'"}]}]}]}'
# → {"partialSuccess":{}}
```

The run then shows under **traces** with that service selected in the rail.

### Listing and revoking

```bash
pnpm token:list          # id, service, active or revoked, last used, label, origins — never the token
pnpm token:revoke <id>
```

A revoked token's POSTs stop at once; preflights from its origin may still be answered for up to
30 seconds, which lets nothing through.

## Request indicators for Zeus (IKN-88)

`GET /api/sli?service=&from=&to=[&pathPrefix=|&excludePathPrefix=]` answers one service's request
count, 5xx count and p95 latency over a window, read from the nginx access lines, plus
`ingestedThrough` — how far the collector has stored. Zeus's post-deploy verification (ZEU-93)
compares the 30 minutes before a deploy with the 10 after. Three one-time steps on ks-b, in this order.

### 1. nginx writes the request time

The `main` format in `/etc/nginx/nginx.conf` gains `$request_time "$upstream_status"` before
`"$host"` — the block in [§1 of the access-log section](#1-nginx-says-which-site-each-line-is-for-ikn-84)
is the current one. The vhosts with a file of their own (bots, fiducia, folio, iknos, zeus) switch
their `access_log` from `combined` to `main`. Then `sudo nginx -t && sudo systemctl reload nginx`.

Lines written before the reload have no duration. Zeus's 30-minute baseline therefore has no p95
for half an hour after the switch, and its latency rule stays silent until then — the counts and
the probes still work.

### 2. The token, on both sides

```bash
openssl rand -base64 24
```

The same value goes in Iknos's `env_production` as `IKNOS_SLI_TOKEN` and in Zeus's, then
`pm2 reload ecosystem.config.js --update-env` in each. Unlike `IKNOS_INGEST_TOKEN` this one is a
secret: it never leaves ks-b. Without it the route answers 503 and nothing else changes.

### 3. The vhost refuses the route from outside

`deploy/nginx/iknos.conf` carries `location ^~ /api/sli { deny all; }`. Install it as any vhost change
(above), then check both sides:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://iknos.1991computer.com/api/sli          # 403
ssh debian@ks-b "curl -s -H \"Authorization: Bearer \$TOKEN\" \
  'http://127.0.0.1:6900/api/sli?service=pfa-front&from=$(date -u -d '-30 min' +%FT%TZ)&to=$(date -u +%FT%TZ)'"
```

The second answers a JSON object whose `timed` grows from zero once step 1 is live.

## Itinera's reads (IKN-124)

`GET /api/itinera/operation?service=&method=&route=&from=&to=` answers one operation's requests,
5xx and p95 per 2-minute interval and its last five 5xx; `GET /api/itinera/seen?service=&method=&path=&status=&after=`
answers the access line one console request left, or `{ line: null }`. Both read the nginx access lines,
like `/api/sli`. `route` is a template (`/api/logs/:id`), matched like the log view's route filter.
The site is named by `service=` or by `host=`, the domain Itinera's production base URL has: the row whose
`hosts` lists it, else the row whose own log is `<first label>.access.log` (`iknos.1991computer.com` → `iknos-front`).

`GET /api/itinera/traffic?host=&method=&route=&from=&to=&bucketMs=&timeZone=` (IKN-160) answers the same
operation over up to 31 days: calls, 5xx and a latency histogram per interval, the status codes, the average calls
at each hour of `timeZone`, and the last five 5xx. The histograms share 64 log-spaced bins from 1 ms to 60 s
(`LATENCY_BINS` in `nest-api/src/contracts/itinera.ts`, the `EDGES` of Itinera's charts), so intervals are merged
before a percentile is read. The lines go back `IKNOS_RETENTION_DAYS`; `dataFrom` says where they start when that is
inside the window. Seven days of the busiest API route (14 757 lines) took 81 ms in MySQL on 2026-12-31.

`GET /api/itinera/fleet?apps=<host/path,host/path>&timeZone=` (IKN-161) answers the last 24 hours of every app in one
call: 48 half-hour volumes and the same by 15 minutes (96, counted from `from`), calls per minute, p10 to p95 over the
day and per half hour, a latency histogram per half hour on the same bins (IKN-164), and the calls by hour. Only
the lines under each app's path count, since nginx logs pages and images too; `/health`, `/api/health` and
`<path>/health` are left out. An app no site serves comes back with `service` and `traffic` at `null`.

Itinera runs on ks-5-canada too and calls `http://127.0.0.1:6900`, so the token never crosses the
network. One value, generated on the box, goes in `/var/www/iknos/ecosystem.config.js` as
`IKNOS_ITINERA_TOKEN` and in `/var/www/itinera/ecosystem.config.js` as `IKNOS_READ_TOKEN`, then
`pm2 startOrReload <file> --env production --update-env` in each. Without it the routes answer 503 and
Itinera's panel says Iknos is not connected. `deploy/nginx/iknos.conf` refuses `/api/itinera` from
outside.

## Castellum's read (IKN-154)

`GET /api/castellum/services` answers one row per service of the registry: `status`, `checkedAt`, and three figures over
the last 10 minutes. What Iknos does not know is `null`, never 0.

- **`up`**: the last health probe is under 90 seconds old and got a 2xx. Without a current probe, the last `/metrics`
  scrape that worked is under 90 seconds old.
- **`down`**: the last health probe is under 90 seconds old and failed.
- **`unknown`**: neither is that recent. Nothing checks the service, its scrape fails, or its collector stopped.
- **`checkedAt`**: the last probe or successful scrape, `null` after a day without either. A log line does not count: nginx
  writes one for a service that is down.
- **The figures** come from the app's own `http_requests_total` when it publishes one, as in the service view, and from the
  nginx access lines for the other sites. A front's lines can include its API's requests, when they share a vhost.

`GET /api/castellum/services/:service/series?days=` (IKN-158) gives the same three figures by interval, over 1 to 30 days, from
the same source and with the same token. An access line lives as long as the logs do: before that, the points are `null`. So
is an interval without a line in which nothing probed the site. Nothing more is measured or stored for it.

Castellum's API is on ks-b and calls the public URL. Three steps, once the release is out:

1. On ks-5-canada, a new value (`openssl rand -base64 24`) in `/var/www/iknos/ecosystem.config.js` as
   `IKNOS_CASTELLUM_TOKEN`, then `pm2 startOrReload <file> --env production --update-env`. The same value goes to Castellum's
   API. Without it the route answers 503.
2. `deploy/nginx/iknos.conf` installed on ks-5-canada, as any vhost change: it lets ks-b's two addresses through, nobody else.
3. From anywhere but ks-b, `curl -s -o /dev/null -w '%{http_code}\n' https://iknos.1991computer.com/api/castellum/services`
   answers 403.

## Reports to Zeus (IKN-157)

The central API tells Zeus about each run of its crons, when it ends, and about its calls to outside services. All of it
goes under the app name `iknos`.

| Cron | Schedule | What it does | `skipped` when |
|---|---|---|---|
| `partition-maintenance` | `0 3 * * *` | creates the days ahead, drops the expired ones | no partition to create or drop |
| `metric-rollup` | `7 * * * *` | hourly aggregates of the raw metrics | no finished hour left to roll up |
| `span-content-purge` | `17 * * * *` | deletes the expired content of OTLP spans | nothing expired |

`partition-maintenance` is `failed` too when the rollup it waits on fails, since the raw days then stay. The same passes
also run after each boot: those are not scheduled, so they are not reported.

| Service | Called for | A failure is |
|---|---|---|
| `ipwho.is` | the whois of an address, on a click | a status other than 200, a timeout, an unreadable body. "Nothing for this address" is an answer |
| `spira` | the AI quality screen's tickets | a status other than 2xx, a timeout. A 404 on a ticket read back is an answer: it was deleted |

The calls are counted and sent every five minutes and at shutdown. A failure is also sent at once, ten a minute at most.
No address, ticket or error message is sent, only counts, statuses and error codes.

The collector on ks-b (`iknos-collector`) has none of these crons or calls, so it reports nothing and needs no setting.

One step, on ks-5-canada. The token is already there, for the deploy reports. In `/var/www/iknos/ecosystem.config.js`, add
beside `ZEUS_INGEST_TOKEN`:

```js
  ZEUS_INGEST_URL: "https://zeus.1991computer.com/api/cron-runs",
```

then:

```bash
pm2 startOrReload /var/www/iknos/ecosystem.config.js --env production --update-env
```

Without it the API runs the same and sends nothing. Afterwards, `metric-rollup` appears on Zeus's `/cron` page at the next
`:07`. If it does not, `pm2 logs iknos-api` has one line starting with `Zeus takes no report`.

No cron pins a time zone: they fire in the server's, and Zeus reads the schedules in UTC. If `date +%Z` on ks-5-canada is
not `UTC`, `partition-maintenance` will show as overdue at the wrong hour.
