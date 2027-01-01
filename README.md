# Iknos

A self-hosted monitoring console for a small fleet of applications running on a single VPS.
Logs, metrics, issues and alerts for apps you already run, without operating an ELK stack to
get them.

**Status: M1 and M3 shipped, M2 and M4 in progress.** The whole console is the real Next app at
**<https://iknos.1991computer.com>** — the service rail over logs, service, issues and alerts,
with the four authentication screens in front of it. M1 delivered logs end to end, M3 grouped
errors into issues and added the alert rule engine. M2 is metrics and health, part landed. M4 is
the nginx access logs: a second ingestion source, so that what nginx answered without proxying —
and the traffic of a static site with no process at all — is readable beside everything else.
Work is tracked in Spira under the `IKN` project.

---

## The founding principle

**The tool is disposable, the interfaces are not.**

A monitored application writes ECS NDJSON to stdout and exposes `GET /metrics` in Prometheus
text format. It never talks to Iknos, never imports an Iknos client, never knows Iknos exists.
Iknos reads what PM2 already writes to disk and what the app already exposes over HTTP.

The consequence is the point: replacing Iknos with Loki or Grafana later is a collector swap
with zero change in the monitored applications.

## How it works

```
app (pino + @elastic/ecs-pino-format)
  │  stdout ──▶ ~/.pm2/logs/*.log
  │  GET /metrics (Prometheus text)
  ▼
iknos-api (NestJS)          tailer → parser → batch writer → MySQL
  │                         in-process event bus → SSE live tail
  ▼
iknos-front (Next App Router) ── /api/* over localhost, session cookie forwarded
```

- **Ingestion** is `tail -f` as a service. It follows PM2's log files by `stat` polling,
  tracking `(dev, inode, byteOffset)` so rotation, truncation and restarts resume exactly —
  the inode is what makes a rotation detectable rather than silently producing garbage from a
  byte offset that now means something else. The batch insert and the offset update share one
  transaction, which is what delivers no-loss-no-duplicate rather than careful sequencing.
- **Storage** is MySQL 8 with `log_entry` in daily `RANGE` partitions. Retention is
  `DROP PARTITION` — instant, and it returns disk to the OS, which a batched `DELETE` never
  does. The cost is full-text search — InnoDB forbids `FULLTEXT` on a partitioned table — so
  search is indexed filters over a mandatory time range plus `LIKE` on the pruned set. That
  trade is fine here: InnoDB's tokenizer shreds paths, UUIDs and trace ids, which is most of
  what you actually want to search a log for. Default retention is 14 days.
- **The API** serves keyset-paginated log queries, a volume histogram, a trace view assembled
  from rows sharing a `trace.id`, and a live tail over SSE. Every list response carries
  `meta.tookMs`, which the status bar renders, so a query that has quietly become slow is
  visible without going looking.
- **Self-observation** — Iknos logs through the same pino emitter it asks of everything else,
  so it is monitored by its own pipeline with no special casing.

### Three ways in, and a fourth for spans

Tailing covers everything with a stdout, which is every backend and every server-rendered page.
It cannot reach a browser: a page has no stdout, so a JavaScript error never touches the host's
disk. Sentry, OpenTelemetry and pino's HTTP transports all resolve that the same way, because
there is only one way out of a browser — a POST.

So there is exactly one write route, `POST /api/ingest`, and it accepts **the same ECS JSON the
app would have printed to stdout**, through the same parser, into the same table. One schema, one
definition of what a log line is, and a posted browser error is indistinguishable from a tailed
server line once it lands.

It stays on the collector for everything else, and not out of purism: a process that crashes does
not POST its own stack trace. Tailing catches the crash, the OOM kill, PM2's restart line and the
output of libraries nobody controls.

The route is `@Public()` — a page on another domain has no session and never will. Four cheap
checks stand in for one, and the token is deliberately the weakest: it ships inside a JavaScript
bundle, so it names a sender rather than authenticating one, exactly like a Sentry DSN key. The
service registry lookup, the origin allowlist and the rate limit are what actually hold. With no
token configured the route answers 503 and the rest of the API boots normally.

`front/src/instrumentation-client.ts` is the reference client, meant to be copied into the fleet's
other frontends rather than imported by them.

The third arrived with IKN-16, and it is the collector again with a different pair of glasses: an
**nginx access log**, followed by the same tailer with the same rotation and offset guarantees,
parsed from `combined` instead of from ECS. It exists for what no application can report — what
nginx answered without ever proxying — and for a static site that has no process to report
anything at all. A `Source` names its files and reads one line; everything below that has always
dealt in one record type and did not change.

Which service a line belongs to comes from the **registry row**, not from the line: `combined`
carries no `$host`, so each vhost writes its own file and `Service.logGlob` says whose it is.

### And spans, over OTLP (IKN-87)

The fleet's browser apps built on the Officina engine — Opifex, Vidar, Auscult, Groma, Auspex —
run AI pipelines in the page, and a pipeline run is a tree: a run, its steps, the model calls
inside them, each with a duration and a parent. That is what a log line cannot hold, so it does
not go through the log path at all. The apps export **OpenTelemetry traces** following the GenAI
semantic conventions, and Iknos accepts exactly that:

`POST /api/otlp/v1/traces` — **OTLP/HTTP with a JSON body**, traces only. Not protobuf (415), not
logs, not metrics. The body is read as text whether it arrives as `application/json` or as the
`text/plain` a page's final `navigator.sendBeacon` is sent as, so the beacon stays a CORS-simple
request. Spans land in `span`, day-partitioned like `log_entry` and dropped on the same
`IKNOS_RETENTION_DAYS`, with the four GenAI usage fields (`gen_ai.operation.name`,
`gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`) promoted to
columns and everything else kept in `attrs`. A resent batch is stored once.

**One write token per application**, not one global one. A row in `ingest_token` holds the
SHA-256 of the token — never the token — the one service it writes for, and the exact origins a
browser may send it from. The token decides the service: `service.name` in the payload is
dropped unread, so Opifex's token cannot file spans as Vidar, or as Iknos. It is sent as
`X-Iknos-Token` on a `fetch`, or as `?token=` on the beacon, which cannot set a header — and
that query parameter is redacted before any log line that could hold it is stored (nginx's
access log, the API's own access line, the unhandled-error log). It grants nothing else: no read
route accepts it. `pnpm token:create <service> --origin https://<app>.1991computer.com` prints a
token once; `pnpm token:revoke <id>` ends it.

CORS is answered for this route only, from the tokens: a preflight is allowed for any active
token's origin (it carries no token), the POST is then held to its own token's list (403), and
`Timing-Allow-Origin` follows the same rule so the apps can measure the bytes they send here
with the Resource Timing API. Rate limits are per token (120 a minute) and per address (240),
both in Redis, both configurable. The **Traces** view lists a service's runs over the range and
opens one as a nested waterfall — the tree rebuilt from parent ids, every bar on the run's own
clock, a span's attributes on hover or click. It is a different component from the log trace
view, which stays flat on purpose. Design: `docs/superpowers/specs/2026-11-12-otlp-traces-design.md`.

**Span events, and content kept apart** (IKN-87 v2). A span's `events` are stored in `span_event`
— day-partitioned on their span's `ts`, so they keep the span's window and go with it: the
Officina apps send their gate verdicts as `gen_ai.evaluation.result` (name, `pass`/`fail` label,
score, rule index) and a reviewer's decision as `officina.human.feedback`. **Content** — the GenAI
messages (`gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`), an
evaluation's explanation, a reviewer's note and edit, and the span's `status.message` — never
reaches `attrs`: it is taken out at ingest into `span_content`, each value with an `expires_at`
of now plus the batch's own `officina.content.retention_days` (default 7 when absent or
malformed), capped by `IKNOS_CONTENT_MAX_RETENTION_DAYS` (30) and by `IKNOS_RETENTION_DAYS`. An
hourly purge (`:17`, and at boot) deletes the expired rows in bounded batches; the spans and
events stay. The span itself records when its content goes (`content_until`, `content_days`), so
the run detail can say "content expired after 3 days" rather than "metadata only" once it has.
The run list counts failed evaluations and human decisions per run; the waterfall marks them on
their span (✕ ✓ ◆), and the inspector shows them with the content while it is retained.

### The read routes

Every one of them sits behind the session guard, which is registered globally and denies by
default — a route is public only if someone wrote `@Public()` on it.

| Route | What it answers |
|---|---|
| `GET /api/logs` | Filtered search, keyset-paginated, newest first |
| `GET /api/logs/histogram` | Counts per interval and per level, server-chosen granularity |
| `GET /api/logs/trace/:traceId` | The lines sharing a `trace.id`, in order |
| `GET /api/logs/stream` | Live tail over SSE, straight off the in-process bus |
| `GET /api/services` | The registry, for the filters and the service rail |
| `GET /api/services/:service/runtime` | Header chips, health pills and the runtime gauges — the facts that are true now |
| `GET /api/services/:service/signals` | Throughput, 5xx rate and p95 over a range, from raw samples or their hourly rollups |
| `GET /api/traces` | One row per OTLP trace of a service over a range: root span, duration, span count, status, tokens, models, failed evaluations, human decisions (IKN-87) |
| `GET /api/traces/:traceId` | Every span of one trace, in start order, with its events and its content while retained (IKN-87) |
| `POST /api/ingest` | The browser's log write route — see above |
| `POST /api/otlp/v1/traces` | OTLP/HTTP JSON traces, with a per-application write token — see above |
| `GET /api/sli` | One service's requests, 5xx and p95 over a window, from the nginx lines, plus how far the collector has stored — Zeus's post-deploy verification, bearer token, loopback only (IKN-88) |
| `GET /api/itinera/operation`, `GET /api/itinera/seen` | One operation's requests, 5xx and p95 per 2-minute interval with its last five 5xx, and the access line one console request left, from the nginx lines — Itinera's operation pages, bearer token, loopback only (IKN-124) |
| `GET /api/itinera/traffic` | One operation's calls, 5xx and latency histogram per interval, its status codes and its hours in the caller's time zone, over up to 31 days of nginx lines — Itinera's latency charts, same token (IKN-160) |
| `GET /api/itinera/fleet` | The last 24 hours of every app asked for in one call: calls, volumes by half hour and by 15 minutes, latency percentiles, band and half-hour histograms, calls by hour, for the lines under each app's API path without its health checks — Itinera's Fleet and Apps screens, same token (IKN-161, IKN-164) |
| `GET /api/castellum/services` | Every service of the registry: up, down or unknown, and its requests a minute, 5xx share and p95 over the last 10 minutes, `null` where Iknos has no figure — Castellum's map, bearer token, ks-b only (IKN-154) |
| `GET /api/castellum/services/:service/series?days=` | One service's requests a minute, 5xx share and p95 by interval over 1 to 30 days, `null` where nobody measured — the curves of Castellum's map, same token, ks-b only (IKN-158) |

`from` and `to` are **required** on the log routes, on `signals` and on `sli`, and a request without both
is a 400, never a widened default. That single rule is what the partitioning rests on: the range predicate lets
MySQL discard whole partitions before it evaluates a filter, and one forgotten parameter would
otherwise turn a page load into a scan of the entire retention window.

### Measured

On **10,240,001 rows** across seven daily partitions (4.5 GB), on a laptop — median of five runs:

| Query | |
|---|---|
| Search, one day, one service | **2 ms** |
| Search, one day, one service, `LIKE` substring | 275 ms |
| Search, one day, page 20 by cursor | 240 ms |
| Search, seven days, `level >= 50`, every service | **4,719 ms** |
| Histogram, one day, 24 buckets, every service | 920 ms |
| Histogram, one day, one service | 494 ms |
| Trace lookup, seven days | **4 ms** |
| `DROP PARTITION` of all 10.2 M rows | 2,043 ms, 4.5 GB returned |

Two things to read out of that. The common case — a day, a service — is instant, and so is a
trace. The weak spot is a **wide window with no service filter**: seven days of every service at
`level >= 50` takes nearly five seconds, because a range predicate on `level` cannot also use
`ts` inside the same index. If the fleet ever grows to this volume, that query needs either a
mandatory service filter or its own composite index.

This is a ceiling, not an expectation. The fleet these numbers were built for logs a few thousand
lines a day, not the 1.4 million a day this table holds — roughly **150× more than reality**. At
the real volume every one of these is sub-millisecond and none of the partitioning matters. It is
measured here so the number exists before someone needs it, not because it is needed now.

### The partition window

Partitions do not appear by themselves. A job runs once at boot and again at 3 a.m., keeps **three
days of partitions ahead** of today, and drops every partition older than `IKNOS_RETENTION_DAYS`.
Both halves are `ALTER TABLE`; neither reads or writes a row through the query planner.

Its failure mode is the reason the migration ships a `p_future VALUES LESS THAN MAXVALUE`. If the
job stops, ingestion does not: rows keep landing in `p_future`, and the only consequence is a
table that is no longer pruned. Degraded, not broken, and a restart catches the window up. That is
also why a failure inside it is logged and swallowed rather than thrown — a maintenance job that
can crash the API at boot is a worse problem than the one it solves.

The names in those statements are interpolated, because DDL cannot be parameterised. What makes
that acceptable is that a partition name is always either generated from a `Date` or read back
from `information_schema` and matched against `/^p\d{8}$/` — never from anything a user typed.
It is checked at the point of use, not assumed.

**Size in steady state.** At the 440 bytes per row the benchmark above works out to — 10.24 M rows
in 4.5 GB, secondary indexes included — a 14-day window costs:

| Lines per day | Table, at rest |
|---|---|
| 5,000 — roughly what this fleet writes | 31 MB |
| 100,000 | 615 MB |
| 1,000,000 | 6.2 GB |

So the honest answer for ks-b is tens of megabytes, and the retention window exists for the shape
of the growth rather than its size: bounded and predictable beats small.

**What it costs while it runs**, measured on a laptop against 200,000-row partitions, with a
writer and a reader hammering the table throughout:

| Pass | Duration | Slowest insert | Slowest read |
|---|---|---|---|
| Daily, nothing to do | 2 ms | — | — |
| `DROP PARTITION`, 200 k rows | 217 ms | 124 ms | 95 ms |
| Catch-up `REORGANIZE`, 200 k rows out of `p_future` | 2,131 ms | **2,124 ms** | 132 ms |

The last row is the one to know about: a `REORGANIZE` that has to move rows **blocks writes to the
table for its whole duration**, while reads carry on. That is the first pass after a deploy, or
the first after the job has been down — never the daily one, because in steady state `p_future` is
empty and there is nothing to move. The collector queues 20,000 records before it drops any, so a
two-second stall is absorbed unless the fleet is writing more than 10,000 lines a second, which is
roughly two thousand times what it does.

### Crash-tested: zero loss, zero duplicates (IKN-119)

With `IKNOS_INGEST_TRANSPORT=kafka`, a log line goes from the file to Kafka, and from Kafka to
MySQL ([ADR 0001](docs/adr/0001-kafka-between-ingestion-and-storage.md),
[the tutorial](docs/kafka-tutorial.md)). `pnpm --dir nest-api kafka:chaos` checks the delivery
guarantees by force:

1. A generator writes numbered lines to a fake PM2 file at 50 a second.
2. A real API process, built and booted for the run, tails that file.
3. While lines are still being written, the API is killed at the two points that matter, the broker is `kill -9`ed, and the
   file is rotated.
4. At the end, `log_entry` must hold exactly one row per line, under the `event_id` that the line's place in the file
   determines.

The crashes happen at exact points: `IKNOS_CHAOS_CRASH` (`src/chaos/crash-point.ts`) makes the process
`SIGKILL` itself at a named point. A random `kill -9` would only hit these windows by luck.

| Crash | Without the design | What holds |
|---|---|---|
| API killed after the broker's ack, before the file offset is written | The lines are read again and stored twice | They are re-published under the same `event_id`, and `INSERT IGNORE` on `(event_id, ts)` stores them once |
| API killed after the MySQL commit, before the Kafka offset commit | The batch is redelivered and stored twice | Same dedup: the redelivered rows are ignored |
| Broker `kill -9`, down for 10 s, then restarted | Lines read while it is down are dropped | Unacked records are capped and the tailer pauses; the file offset only moves after an ack |
| File rotated in place (copy, then truncate, as pm2-logrotate does) | The old offset points into a file that no longer exists | The tailer detects the truncation and starts again from byte 0; the event ids change because the file's content changed |

**Measured, three runs in a row on a laptop, 2026-12-17:**

| Run | Lines written | Records published | Rows stored | Missing / duplicated / unexpected |
|---|---|---|---|---|
| 1 | 5,010 | 5,606 | **5,010** | 0 / 0 / 0 |
| 2 | 4,068 | 4,663 | **4,068** | 0 / 0 / 0 |
| 3 | 4,401 | 4,996 | **4,401** | 0 / 0 / 0 |

In each run about 600 records reached Kafka twice, after the crash between the ack and the offset
write. Not one was stored twice. Delivery is at-least-once, and the stored result is
exactly-once.

The one limit is documented, not hidden: a file rotated away **before** the tailer has read
its tail loses that tail, with Kafka or without it. So the script rotates a file the tailer has
caught up on.

The run needs the local broker (`pnpm kafka:dev`) and the dev MySQL. It is on demand only, and it is not part of
the fast checks.

## The choices, and what they cost

### ECS, and why not OpenTelemetry

A log line here is **ECS** — Elastic Common Schema — which is to say `@timestamp`, `log.level`,
`message` and `url.path`, rather than whatever each application felt like calling them.

The obvious alternative was OpenTelemetry, and it was declined on what OTel is actually for. It
is three things: a vocabulary of field names, a wire protocol called **OTLP** for pushing
telemetry to a backend, and SDKs that instrument your code. Its distinguishing feature is
**traces** — trees of spans, each carrying a parent and a duration, which is what produces the
waterfall saying a 340 ms request spent 300 ms inside one query. Iknos stores lines, not spans. A
log line has a timestamp, not a duration and a parent, and the log half of OTel is exactly what
ECS already gives.

That is less of a fork than it looks. Elastic donated ECS to OpenTelemetry in 2023 and the two
vocabularies have been merging into OTel's semantic conventions since — which is why the HTTP
fields written here (`http.request.method`, `url.path`, `url.query`,
`http.response.status_code`, `user_agent.original`) are already the names both sides agree on.
What stays ECS-only is small and mechanical:

| ECS | OTel |
|---|---|
| `client.ip` | `client.address` |
| `@timestamp` | `Timestamp` |
| `log.level` | `SeverityText` + `SeverityNumber` |
| `message` | `Body` |
| `event.duration` (ns) | span duration |

A collector renames those in a processor block. It is a config file, not a re-instrumentation.

For **logs**, that is still the answer: rows share a `trace.id` and the log trace view assembles
them, which answers *show me every line from this request across services* — and not *where did
the 300 ms go*, which no amount of log correlation ever will.

For **traces**, the answer changed with IKN-87, because something in the fleet finally produces
them. The Officina apps run AI pipelines in the browser, and a pipeline run *is* a tree of timed
steps — the shape OTel exists for and ECS has no word for. So Iknos now accepts **OTLP traces**
(OTLP/HTTP, JSON encoding) on `POST /api/otlp/v1/traces`, stores them as spans with their parents
and durations, and draws the waterfall. It is deliberately narrow: traces only, JSON only, and
only from senders holding a per-application write token. OTLP logs and metrics are still not
accepted — logs stay ECS on stdout, metrics stay Prometheus text, and the founding principle for
both is untouched. A trace exporter is the one place an application knowingly talks to its
telemetry backend, and even there it speaks the standard protocol, not an Iknos client: pointing
the exporter at any other OTLP backend is a URL change.

### What portability actually costs

Three layers are worth separating, because they are standard to very different degrees. **The
format** is what one line looks like — ECS, an industry standard, and the layer baked into every
monitored app. **The transport** is how the line travels; there are two, one standard and one
not. **The backend** is what stores and shows it — Iknos, disposable by design.

Measured in lines of application code, deleting Iknos tomorrow and installing Loki instead costs:

| | |
|---|---|
| every server-side app in the fleet | **0 lines** |
| each frontend's browser reporting | **~20 lines**, one `send()` function |

The stdout half is free because nothing in an application knows the collector exists: it prints,
PM2 writes a file, and Filebeat, Vector, Fluent Bit or an OTel collector's `filelog` receiver all
read files for a living. The POST half is not free, because the URL, the `X-Iknos-Token` header
and the `{service, events}` envelope are Iknos's own invention. OTLP is the industry standard for
that job and is deliberately out of scope — its envelope is deeply nested and its browser SDK
weighs hundreds of kilobytes, which is machinery without a counterpart for six apps and one user.
A second OTLP endpoint would sit beside this one without changing anything else.

One distinction the numbers hide: Iknos is not *interchangeable*, it is *disposable*. Nobody
swaps the collector for Filebeat and keeps Iknos running — the whole thing is deleted and
something else installed in its place. What has to be portable was never Iknos. It is the
interface its applications depend on, and they depend on almost nothing.

### pino, and why not winston

winston's central idea is that the application decides where its logs go: file transports,
rotation, HTTP shipping, each with its own level and format, all configured inside the app.
pino's is that the application prints and forgets, and the platform routes.

The second one is this project's founding principle. Choosing winston would have meant buying a
feature set whose entire purpose is the thing the architecture was designed against.

What follows from it:

- pino's default output already **is** the ingestion format. No adapter, no formatter to
  configure, nothing to get wrong.
- Expensive work — pretty-printing, shipping over a network — runs in a worker thread rather
  than on the request path.
- Its numeric levels, 10 trace through 60 fatal, are the parser's `LEVELS` map rather than a
  translation of it.
- `nestjs-pino` gives per-request child loggers, which is where a `trace.id` attaches.
- Speed matters more here than in an ordinary application, because Iknos logs through the same
  emitter it demands of everything else. A slow logger would tax the monitoring itself.

**The cost is that pino is less forgiving.** Its redaction runs *after* `formatters.log`, so a
converted request is `http.request.headers` while one that failed to convert is still `req` —
cover one shape and the other publishes the credential. That is not hypothetical: it shipped,
and session cookies were found in the table by reading it. `src/common/logger.ts` now lists both
spellings and says why. winston's in-process formatting pipeline is easier to reason about, and
that is the trade which bought the architecture.

None of which disqualifies winston as an emitter elsewhere in the fleet. Elastic ships
`@elastic/ecs-winston-format` too, and the parser accepts three grades of input — full ECS, bare
JSON, plain text — so a winston application lands in the table regardless. It simply lands with
fewer promoted columns unless configured for ECS. The difference is that with pino the right
thing is the default.

### No adapter layer

The tempting move, when a backend might one day be swapped, is to wrap the sending in a facade so
the swap is easy. It was not made, for three reasons.

**It already exists.** `front/src/lib/report.ts` exposes `report()` and `initErrorReporting()`;
application code never sees the URL, the token or the envelope. Another layer would wrap a
wrapper.

**There is nothing to wrap on the server.** Applications call pino, and pino is not Iknos — swap
the backend and pino stays exactly where it is. A facade there would defend against a risk that
does not exist, at the price of re-exposing child loggers and serializers one by one.

**And an interface would not shrink the swap.** What sits behind it is twenty lines with exactly
one implementation; on the day it changes, those lines are deleted and new ones written. An
abstraction does not make deletion cheaper.

The abstraction that pays here is the format. An adapter abstracts a function call and only works
inside one codebase; a data format works across languages, processes and tools nobody has chosen
yet — which is the layer this project spent its portability budget on, deliberately.

If the swap cost ever needs reducing further, the lever is packaging rather than indirection:
`report.ts` is meant to be copied into each frontend, so five fronts make a swap five edits
instead of one. At two fronts, copy-paste still wins.

## Two things this got wrong

Both were found by trying to prove the opposite of what the ticket claimed, and both are recorded
here because the method is the transferable part, not the bug.

### A dead flag that had never worked

`nest-api/tsconfig.json` declared nine path aliases, PM2 launched the process with
`-r tsconfig-paths/register` to resolve them, and 209 imports across `src/` and `test/` used none
of them. The ticket concluded that production, the dev watcher and the test runner were all broken
by that gap.

Two of those three were false. `@nestjs/cli` rewrites aliases **at emit time** —
`tsconfigPathsBeforeHookFactory`, a TypeScript transformer the CLI pushes into `transforms.before`
on every emit, including the incremental ones in watch mode. After a build,
`dist/src/common/*.js` reads `require("../config/body-limit")`, and a grep across the whole of
`dist/` finds no alias specifier at all. Raw `tsc` does not do this; the CLI does. Production and
`pnpm dev` had never been broken. Only vitest was, and that fix was one line.

The register flag was worse than redundant — it was **incapable** of the job its own comment
claimed. Proven by negative control: raw `tsc` output, aliases left unrewritten, planted in
`dist/` and launched with PM2's exact flags, which throws `Cannot find module
'@config/body-limit'` from inside the hook. With `baseUrl` at `./` and the paths pointing at
`./src/*`, the resolver aims at the TypeScript source, which `require` cannot load. It could never
have caught a single alias, on any day, in any configuration.

Then removing it broke the deploy. The first release crash-looped on `Cannot find module
'tsconfig-paths/register'` at preload: the synced ecosystem file no longer carried the flag, but
**`pm2 reload` never applies a `node_args` change to a running process**. PM2 kept relaunching
with the old argument list, and because the same commit had dropped the package, dead config
became fatal config. It took a `pm2 delete` and a `pm2 start` to clear. Deleting something unused
is not free when a process manager is caching the arguments.

### A limit nobody chose, hiding a bug nobody had hit

`POST /api/ingest` advertises a batch of a hundred events. Express was applying its default 100 kB
body limit, which nobody in this repository had chosen.

A browser error weighs one to three kilobytes of escaped stack trace, so the body saturated around
forty events — less than half the advertised batch. The failure mode is what makes it worth
recording: invisible while a page throws twice, systematic the moment a component loops on every
render. It broke **exactly** the batch that mattered. And `report.ts` swallows its failures by
design, so nothing anywhere said so. `JSON_BODY_LIMIT` is 1 MB now, about 10 kB an event.

The test written to prove the 413 found a 500 instead. The body parser runs ahead of the Nest
router, so what it throws is a bare `Error` rather than an `HttpException` — `AllExceptionsFilter`
read that as a bug, answered "internal error" and logged a stack trace, blaming the server for a
request it had just refused correctly. That had been true before the ticket, and on every route
rather than this one. Malformed JSON now answers 400 across the API instead of 500.

## The interface

Service-scoped, not fleet-wide: you pick a service in the rail and the whole screen answers
about that service. A dark chassis that never moves, a light work surface you read for an
hour, and the log stream as a dark window inset into it. One screen at 1440×900, no page
scroll. Keyboard is a first-class input (`j/k`, `⌘K`, `⌘L`, `⌥⏎`), advertised permanently in
the status bar.

Views whose data does not exist yet are **absent, not faked** — no placeholder charts, no
lorem numbers.

See [`docs/design/iknos-prototype.dc.html`](docs/design/iknos-prototype.dc.html) for the
retained mockup.

## Stack

| Layer | Choice |
|---|---|
| API + collector | NestJS, one process, two modules that never import each other |
| ORM | Prisma 7 with `@prisma/adapter-mariadb`, raw SQL where it earns it |
| Database | MySQL 8, daily RANGE partitioning on `TO_DAYS(ts)` |
| Sessions | Redis, opaque cookie, CSRF compared in constant time |
| Web | Next App Router, Tailwind v4, `nuqs` for URL state |
| Deployment | Two PM2 processes behind nginx, built on the target host — `iknos-front` on 3006, `iknos-api` on 6900 |

The repository is laid out like the rest of the fleet: `nest-api/` and `front/` side by side,
each an independent pnpm root with its own lockfile, Prisma inside the API, and one deploy
script per half. Same shape as Zeus, PFA and spira, so a habit learned in one of them transfers
without translation. There is deliberately no root workspace and no shared package — the front
restates the response types rather than importing them, which is the call trekker made and
documents in the files that do it.

Auth is single-account and self-sealing: registration is open while the user table is empty
and closed forever after, enforced by a `UNIQUE` column rather than an environment flag
someone has to remember to set. There is no mail server on the host, so recovery is a
passphrase chosen at account creation.

## Running it locally

MySQL 8 and Redis on loopback, then `cp nest-api/.env.example nest-api/.env` and fill it in.

```
cd nest-api
pnpm install
pnpm migrate:deploy          # schema, including the hand-written partition clauses
pnpm seed                    # the service registry — every PM2 process on ks-b
pnpm seed:user you@example.com
pnpm dev                     # 4310 — also starts the mock fleet (47100–47118) and loads the corpus if the database is empty
```

```
cd front
pnpm install
pnpm dev                     # 3006, /api/* rewritten to 4310
```

**The account is a singleton.** `app_user.singleton` is `UNIQUE`, so `pnpm seed:user` succeeds
exactly once and there is no way to add a second — the same guarantee that seals registration on
the deployed instance. To start over on a laptop, `DELETE FROM app_user` and run it again; the
logs, metrics and offsets are untouched by that, none of them being scoped to a user.

The account this repository's checkout is developed against, and which exists nowhere else — it
is a row in a database bound to `127.0.0.1` and means nothing on ks-b:

| | |
|---|---|
| email | `local.dev@mock.io` |
| password | `azertyazerty` — 12 characters is the floor (`MIN_PASSWORD`), which is why it is not `azerty` |
| recovery passphrase | `mock local recovery` — 13 is the floor (`MIN_PASSPHRASE`) |

The same dev account, on purpose, in every project that has a mock (zeus, spira, trekker): one
thing to remember, nothing derived from an app's name.

What a fresh checkout does **not** get is real data: the collector tails pm2 logs and scrapes
`/metrics` endpoints that only exist on ks-b. So on a laptop `pnpm dev` first runs
`mock/dev-up.ts`, which loads the committed corpus (IKN-61 — the last seven days) when the
database is empty and starts the mock fleet (IKN-64): nineteen fake services under a pm2 daemon
of their own (`PM2_HOME=~/.iknos-mock/pm2`, ports **47100–47118**), writing random log lines the
real collector tails and serving the health and `/metrics` routes it probes. Your everyday
`pm2 list` shows none of it — `pnpm mock:fleet:status` does, or
`PM2_HOME=~/.iknos-mock/pm2 pm2 list`. Two lines in `nest-api/.env` do the wiring
(`.env.example` shows them); `nest-api/mock/README.md` has the whole story — the two daemons,
the ports and why those — and how prod loads the same corpus.

## Milestones

| | Scope |
|---|---|
| **M1** | Walking skeleton — ingestion, log panel, histogram, live tail, trace view, auth, ⌘K palette, collector status |
| **M2** | Metrics and health — Prometheus scraping, health probes, hourly rollups, service and metrics views |
| **M3** | Issues and alerts — error grouping by fingerprint, an alert rule engine, and the views for both |
| **M4** | nginx access logs with visible client IPs and on-demand whois — the host is probed daily |

The emitter side of M1 and M2 lands in the monitored applications rather than here: ECS
logging and a `/metrics` endpoint are one ticket each per app.

Out of scope throughout: notification channels, distributed tracing, HTTP ingestion from other
hosts, per-user roles. The schema keeps each of those additive.

## Documentation

| Document | What it is |
|---|---|
| [`specs/2026-08-10-iknos-nestjs-api-design.md`](docs/superpowers/specs/2026-08-10-iknos-nestjs-api-design.md) | Backend design — storage, ingestion, API, auth, deployment |
| [`specs/2026-08-09-iknos-ui-design.md`](docs/superpowers/specs/2026-08-09-iknos-ui-design.md) | UI design and information architecture, from the mockup |
| [`plans/2026-08-10-iknos-m1-logs-nestjs.md`](docs/superpowers/plans/2026-08-10-iknos-m1-logs-nestjs.md) | M1 implementation plan, 31 tasks, TDD step by step |
| [`design/`](docs/design/) | The mockup, and the exploration that produced it |
| [`memory-alert.md`](docs/memory-alert.md) | The alert on a server short of memory: what it watches, its lines, what to do |
| [`kafka-tutorial.md`](docs/kafka-tutorial.md) | Kafka from zero: what it is, why Iknos uses it, and how a log line travels through it |
| [`adr/0001-kafka-between-ingestion-and-storage.md`](docs/adr/0001-kafka-between-ingestion-and-storage.md) | The decision behind it, with the rejected options and every crash point |
| [`/api/docs-json`](https://iknos.1991computer.com/api/docs-json) | The OpenAPI document (IKN-120): the ingest and OTLP contracts for the apps that call Iknos, every route of the front. Read it in [Itinera](https://itinera.1991computer.com/reference/iknos), which replaced Swagger UI (IKN-123); `pnpm --dir nest-api openapi:export` writes `openapi.json` |
| [`DEPLOY.md`](DEPLOY.md) | The box, the ports, the vhost, and how the mock gets shipped |
| [`mock/index.html`](mock/index.html) | The static mock behind the URL above — one file, no build |

Two documents are kept but **superseded**, because the reasoning in them is still worth
reading: [`specs/2026-08-09-iknos-rust-api-design.md`](docs/superpowers/specs/2026-08-09-iknos-rust-api-design.md)
and [`plans/2026-08-09-iknos-m1-logs.md`](docs/superpowers/plans/2026-08-09-iknos-m1-logs.md)
describe the same product with a Rust backend. The language changed for a reason unrelated to
architecture — carrying an unfamiliar language alongside several other active projects — and
most of the design survived intact.
