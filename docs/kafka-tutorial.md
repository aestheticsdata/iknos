# Kafka in Iknos — a tutorial

This guide explains what Kafka is, why Iknos puts it between reading logs and storing them, and how
the code does it, file by file. It assumes you know Node, MySQL and the rest of Iknos, but nothing
about Kafka.

The *decision* and the reasons behind it are in
[ADR 0001](adr/0001-kafka-between-ingestion-and-storage.md). This page is the *how*: read it first,
then the ADR when you want the reasons for one particular choice.

**Contents**

1. [Kafka in ten minutes](#1-kafka-in-ten-minutes)
2. [Why Iknos uses it](#2-why-iknos-uses-it)
3. [The picture: before and after](#3-the-picture-before-and-after)
4. [The life of one log line](#4-the-life-of-one-log-line)
5. [The guarantee: at-least-once, made idempotent](#5-the-guarantee-at-least-once-made-idempotent)
6. [When things go wrong](#6-when-things-go-wrong) (and [replay](#6b-replay-rebuilding-the-issues))
7. [Watching it: lag, DLQ, alerts](#7-watching-it-lag-dlq-alerts)
8. [Running it](#8-running-it)
9. [Hands-on: commands to try](#9-hands-on-commands-to-try)
10. [Switching a host to Kafka](#10-switching-a-host-to-kafka)
11. [Glossary](#11-glossary)

---

## 1. Kafka in ten minutes

### A log, not a queue

Kafka stores **messages in an append-only log**. A producer appends a message at the end. A consumer
reads from wherever it left off. Reading a message does **not** remove it: it stays until the
retention period expires (72 hours in Iknos). That one property is what makes Kafka different from a
job queue such as BullMQ or RabbitMQ, where a job disappears once it is done.

Because messages stay, several readers can read the same messages at their own pace. A reader can
also go back and read them again: that is called a **replay**.

### The vocabulary

| Term | What it is | In Iknos |
|---|---|---|
| **Broker** | The Kafka server process. It stores the logs on disk and answers clients. | One broker on ks-5-canada, port 6902 |
| **Topic** | A named log, like a table name. | `iknos.logs.v1` (log lines), `iknos.logs.dlq.v1` (dead letters) |
| **Partition** | A topic is split into partitions; each one is an independent ordered log. | 6 partitions for `iknos.logs.v1`, 1 for the DLQ |
| **Offset** | A message's position in its partition: 0, 1, 2… Never reused. | "partition 3, offset 1042" names exactly one message |
| **Key** | Set by the producer. All messages with the same key go to the same partition, so they stay in order. | the service name, e.g. `pfa-nest-api` |
| **Headers** | Small key/value strings beside the message. | `event-id`, `host`, `source` |
| **Producer** | A client that appends messages. | the collector on each host, and `POST /api/ingest` |
| **Consumer** | A client that reads messages. | the writer consumer, which stores them in MySQL |
| **Consumer group** | A named set of consumers that share the work. Kafka remembers, **per group**, the next offset to read in each partition. | `iknos-writer` (stores rows) and `iknos-grouper` (builds issues) |
| **Commit** | A consumer telling the broker "my group is done up to offset N". After a restart, the group resumes from there. | done by hand, only after MySQL has stored the rows |
| **Ack** | The broker telling a producer "I have written your message". | the producer moves the file offset only after the ack |
| **Lag** | Messages written to a partition that a group has not committed yet. The "to do" pile. | `iknos_kafka_writer_lag_messages` |
| **Retention** | How long, or how much, a topic keeps before deleting old messages. | 72 h, capped at 1 GiB per partition |
| **KRaft** | Kafka's built-in metadata quorum. Since Kafka 4 there is no ZooKeeper; one node can be broker and controller at once. | single node, controller on port 6903 |

### Ordering, in one sentence

Kafka keeps order **inside a partition**, never across partitions. That is why the key matters:
with the service name as key, all lines of one service land in one partition, in the order they were
produced. Iknos needs that order to rejoin a multi-line stack trace.

### Two numbers per partition

For each partition the broker knows two offsets:

- the **low watermark**: the oldest message still kept (retention deletes from the low end);
- the **high watermark**: the next offset to be written.

A consumer group adds a third: its **committed offset**. Everything between the committed offset and
the high watermark is the group's lag.

```
partition 3:   [ deleted by retention | 1000 1001 1002 ... 1041 | 1042 1043 1044 ]
                                       ^low                      ^committed       ^high (1045)
                                                                  \__ lag = 3 __/
```

---

## 2. Why Iknos uses it

At this volume (about 5 M lines a day, one user), a job queue on the Redis we already run would be
enough to move lines from a reader to a writer. Kafka is here for three things a queue does not do
(ADR §1):

1. **Replay.** When a fingerprinting or grouping rule changes, `pnpm issues:rebuild` resets the
   grouper's consumer group and reads the last 72 hours again to rebuild the issues (section 6b).
2. **Independent readers.** Storage and grouping read the same messages, each at its own pace, each
   with its own committed offset. A slow MySQL no longer slows down reading the files.
3. **Order per key.** See above.

It is also the point of milestone M5: to run a real broker and keep a "no loss, no duplicate"
guarantee across a process boundary.

---

## 3. The picture: before and after

### Before: `direct` (still the default)

One process reads and stores in line. The rows **and** the file offset are written in **one MySQL
transaction**, so a crash always resumes from exactly the right byte. The guarantee comes for free.

```mermaid
flowchart LR
  F[log files<br/>pm2, nginx] --> T[Tailer]
  T -->|Chunk: records + offset| W[Writer]
  W -->|one transaction:<br/>rows + ingest_offset| DB[(MySQL)]
  W -->|after commit| BUS[LogBus → live tail]
```

### After: `kafka`

The broker sits in the middle, which splits the single transaction in two. Each half is ordered so
that it can only run **behind** the data, never ahead of it. Section 5 explains why that is enough.

```mermaid
flowchart LR
  subgraph ks-b [ks-b, collector]
    F2[log files] --> T2[Tailer] --> P2[KafkaPublisher]
  end
  subgraph ks-5 [ks-5-canada, central]
    F1[log files] --> T1[Tailer] --> P1[KafkaPublisher]
    H[POST /api/ingest] --> K
    K[(Kafka broker<br/>iknos.logs.v1)]
    K --> WC[WriterConsumerService<br/>group iknos-writer]
    K --> GC[GrouperConsumerService<br/>group iknos-grouper]
    GC -->|issue, issue_event| DB
    WC -->|INSERT IGNORE| DB[(MySQL)]
    WC -->|after commit| BUS[LogBus → live tail]
    WC -->|unstorable| DLQ[(iknos.logs.dlq.v1)]
    LAG[KafkaLagService] -.reads offsets.-> K
    LAG --> M["/metrics → alerts, ingest card"]
  end
  P2 -->|SSH tunnel, port 6902| K
  P1 --> K
```

The switch between the two is one environment variable, `IKNOS_INGEST_TRANSPORT` (`direct` or
`kafka`), set per host. Section 10 covers it.

---

## 4. The life of one log line

Let's follow one line, `{"level":50,"msg":"boom",...}`, written by `pfa-nest-api` on ks-b.

### Step 1 — the tailer reads it

`nest-api/src/ingest/tailer.ts` polls the pm2 log files every second. It splits the new bytes into
lines (`LineBuffer.nextSpan`, `line-buffer.ts`), folds stack-trace continuation lines into the line
before them (`foldStackSpans`, `stack-fold.ts`), and parses each record (`parser.ts`).

For Kafka it also records **where each record starts in the file** (`Chunk.starts`). A folded stack
takes the start of its first line. This position becomes the record's identity in step 2.

The tailer hands a `Chunk` (records, their start positions, the file offset after them) to its sink.
On `direct` the sink is the `Writer`. On `kafka` it is the `KafkaPublisher`.

### Step 2 — an `event_id` is computed

`nest-api/src/kafka/event-id.ts`:

```
event_id = first 16 bytes of SHA-256("file|ks-b|<dev>|<inode>|<start byte>")
```

The same line, read twice (after a crash, say), always gets the same id: same host, same file (dev +
inode), same byte. A rotated file has a new inode, so identical text in a new file gets a new id.

For `POST /api/ingest` the id is `http|<service>|<event.id>`, from the client's ECS `event.id`.
Without one, a retried POST is a new event: that path is at-least-once only.

### Step 3 — it is published

`nest-api/src/kafka/messages.ts` turns each record into a Kafka message:

- **key:** the service name (`pfa-nest-api`), which picks the partition;
- **value:** the parsed `LogRecord` as JSON (`record-codec.ts`). The timestamp is decided here,
  once, so it never changes on a redelivery;
- **headers:** `event-id` (hex), `host`, `source` (`pm2`, `nginx` or `http`).

`nest-api/src/kafka/publisher.ts` (`KafkaPublisher`) sends whole chunks, at most 500 records per
send, through `KafkaProducer` (`kafka-producer.ts`). The producer is idempotent and waits for the
broker's ack (`acks = -1`, "all").

On ks-b the broker address is `127.0.0.1:6902` too: the `iknos-tunnel` SSH process forwards that
port to ks-5.

### Step 4 — the file offset moves, *after* the ack

Only once the broker has acked a chunk does the publisher write the new file offset to
`ingest_offset` in MySQL. If MySQL is down at that moment, the offset waits in memory and is retried,
while publishing carries on. Reading the files must not depend on MySQL.

### Step 5 — the writer consumer stores it

On ks-5, `nest-api/src/kafka/writer-consumer.service.ts` runs a consumer in group `iknos-writer`
with **auto-commit off**. For each batch it gets from a partition, it calls
`WriterLoop.handle` (`writer-loop.ts`), which does, in this order:

1. decode each message. A message it cannot decode, or one with no valid `event-id`, goes to the
   dead-letter topic;
2. insert the rest with `createMany({ skipDuplicates: true })`, which is MySQL's `INSERT IGNORE`,
   on the unique key `(event_id, ts)`;
3. **commit** the partition's offset (the last offset + 1) to the broker;
4. emit each stored record on the `LogBus`, which feeds the live tail.

The column conversion (clamping long strings, mapping fields to columns) is `toRow` in
`nest-api/src/ingest/log-row.ts`, the same function the `direct` path uses. Both paths produce the
same rows.

### Step 6 — it becomes an issue

Independently of the writer, a **second consumer group**, `iknos-grouper`, reads the same message
(`nest-api/src/issues/grouper-consumer.service.ts`, logic in `grouper-loop.ts`). This is Kafka's
"independent readers" at work: two groups, two sets of offsets, the same topic. The grouper's steps:

1. keeps error records only, and rejoins stack lines with `coalesceStream`
   (`stream-coalesce.ts`). A batch can end between a stack's header and its frames, so each
   service's last exception is **held** until the next batch, or for 2 s;
2. in **one MySQL transaction**: looks up the exceptions' `event_id`s in `grouped_event`, keeps only
   the ones never counted, records their ids, and upserts their issues (`issue-fold.ts`,
   `issue-store.ts`, the same code the table pass uses);
3. commits its offset, but never past an exception it is still holding.

### Step 7 — it shows up

The row is in `log_entry`, so search and the Logs view see it, and its issue is in the Issues
panel. The live tail got it in step 5.4, after the commit, so it can never show a line that a
rollback undid.

---

## 5. The guarantee: at-least-once, made idempotent

"Exactly once" across Kafka **and** MySQL is not something any library gives you: a Kafka
transaction cannot include a MySQL insert. Iknos uses the classic alternative:

- **Every hop may deliver a message twice, but never zero times** (at-least-once).
- **The last hop turns duplicates into no-ops** (idempotency), thanks to the `event_id`.

### The two rules that make it work

| Side | Rule | Code |
|---|---|---|
| Producer | Move the **file offset only after the broker acked** the records it covers. | `publisher.ts` |
| Consumer | Commit the **Kafka offset only after MySQL stored** the records. | `writer-loop.ts` |

Both rules mean the same thing: a "done" marker can lag behind the data, but never get ahead of it.
If a crash hits between the data and its marker, the work is simply done again, and doing it again is
harmless:

| Crash between… | What happens | Result |
|---|---|---|
| broker ack and file offset write | the lines are re-read and re-published with the **same** `event_id` | a duplicate in the topic, absorbed below |
| MySQL insert and Kafka commit | the batch is delivered again | `INSERT IGNORE` skips rows already there: no duplicate row |
| reading and anything | nothing was marked done | read again: nothing lost |

The ADR's §6 table lists all eight crash points.

### Why the unique key is `(event_id, ts)` and not `event_id`

`log_entry` is partitioned by day on `ts`, and MySQL requires every unique key of a partitioned table
to include the partitioning column. Adding `ts` does not weaken the dedup, because `ts` is fixed in
the message (step 3): a redelivered record always carries the same `(event_id, ts)` pair. Rows from
the `direct` path have `event_id = NULL`, and NULLs never collide.

---

## 6. When things go wrong

### The broker is down

- The publisher keeps unacked records in memory, up to 20 000 (`MAX_UNACKED_RECORDS`).
- At the cap, `hasRoom()` returns false and **the tailer pauses**: it stops reading the files. The
  lines wait in the log files, and `ingest_offset` says where to resume. Nothing is dropped, and the
  `dropped` counter stays at 0 (on `kafka`, a nonzero value is a bug).
- `POST /api/ingest` answers `503` with `Retry-After: 5`, so the client retries.

The one way to lose lines: the outage outlasts pm2-logrotate's window, so a file rotates away before
it was read. The same is true on `direct` when MySQL is down that long.

### MySQL is down

- The writer consumer's insert fails. It is a **transient** error (see below), so the batch is not
  committed and is fetched again after a backoff of 1 s, 2 s, 4 s, … up to 30 s
  (`retryDelayMs`, `retry.ts`).
- The producers keep publishing, so the topic fills up and **the writer's lag climbs**. That is
  exactly what the lag alert watches.
- When MySQL comes back, the consumer catches up and the lag falls back to zero. Verified for
  IKN-117: MySQL stopped, 300 records published, lag 300. MySQL restarted, lag 0 within seconds,
  300 rows, no duplicates.
- Messages are safe for the retention period, 72 hours.

### A record MySQL refuses: the dead-letter queue

A **poison** record is one that can never be stored, however often you retry it. Retrying it forever
would block its whole partition, and every app whose service hashes to that partition. So
`WriterLoop` sorts errors into two kinds (`retry.ts`):

- **Transient:** a failure of the path, not of the record. Connection refused or reset, pool timeout,
  Prisma `P1001`/`P1002`/`P1008`/`P1017`/`P2024`, the broker. The batch is retried with backoff,
  forever, and never committed in between.
- **Anything else:** retried as a whole batch 3 times (`MAX_BATCH_ATTEMPTS`), since a deadlock looks
  like this and passes. Then the batch is **split**: each record is stored on its own. The records
  MySQL still refuses go to `iknos.logs.dlq.v1`, the rest are stored, and the offset is committed.
  Ingestion moves on.

One guard: if **every** record of a multi-record batch fails on its own, that is the database, not
the records. The loop throws and retries instead of emptying the partition into the DLQ.

A dead letter keeps its original key, value and headers, plus:

| Header | Meaning |
|---|---|
| `reason` | `undecodable` (not a JSON record), `no-event-id`, or `unstorable` (MySQL refused it alone) |
| `error` | MySQL's message, for `unstorable` |
| `source-partition`, `source-offset` | where it was in `iknos.logs.v1` |

The classifier lists what is **known to be transient**, not what is known to be poison. An error
nobody foresaw is therefore retried, then split. It is never dead-lettered on the first try.

### 6a. Proving it: `pnpm kafka:chaos`

`nest-api/scripts/kafka-chaos.ts` kills the API right after the broker's ack, and again right
after the MySQL commit, through `IKNOS_CHAOS_CRASH`. It also `kill -9`s the broker and rotates the
log file, all while lines are being written. It then checks that every line is stored exactly once,
under the right `event_id`. The results are in the README under "Crash-tested".

```bash
pnpm --dir nest-api kafka:dev     # in one terminal
pnpm --dir nest-api kafka:chaos   # in another: PASS or FAIL, in about 2 minutes
```

### 6b. Replay: rebuilding the issues

This is the feature that justifies Kafka over a job queue. Change a fingerprint rule in
`nest-api/src/issues/fingerprint.ts`, deploy, then on ks-5:

```bash
cd /var/www/iknos/nest-api && pnpm issues:rebuild
```

The API stops its grouper consumer, empties `issue`, `issue_event` and `grouped_event`, deletes the
`iknos-grouper` group (so that it starts again from the oldest message the topic still keeps), and
starts the consumer again. Within minutes, every error of the last 72 hours is grouped under the new
rule. The writer is not touched: `log_entry` does not change.

Limits:

- it reaches back 72 hours, the topic's retention;
- resolved and ignored issues come back unresolved;
- rows written by a host still on `direct` are not in the topic, so they are not regrouped.

The route behind the command, `POST /internal/issues/rebuild`, answers on loopback only. ADR §11
explains why the grouper could move onto the stream at all.

---

## 7. Watching it: lag, DLQ, alerts

Iknos watches its own pipeline the way it watches every other app: through a `/metrics` endpoint that
its scraper reads every 30 seconds.

- `KafkaLagService` (`kafka-lag.service.ts`) asks the broker every 15 s for the high watermarks of
  `iknos.logs.v1`, the `iknos-writer` group's committed offsets, and how many messages the DLQ holds.
  The maths is in `lag.ts`.
- **The lag is read from the broker, not from the writer's memory.** With MySQL down the writer
  commits nothing, so the broker-side figure keeps climbing during the very outage it is about. A lag
  the writer measured itself would freeze at its last value.
- `GET /metrics` on the API port (`self-metrics.controller.ts`, loopback only: nginx sends
  `/metrics` to the front, never to Nest) prints:

  ```
  iknos_ingest_transport_info{transport="kafka"} 1
  iknos_kafka_writer_lag_messages 0
  iknos_kafka_grouper_lag_messages 0
  iknos_kafka_dead_letter_messages 0
  iknos_kafka_writer_stored_total 300
  iknos_kafka_writer_duplicates_total 0
  iknos_kafka_writer_dead_lettered_total 0
  iknos_kafka_writer_retries_total 5
  ```

  A value nobody could read (broker not answering) is left out rather than written as 0.

- **Alert rules** (`alerts/rules/gauge-rules.ts`):
  - `kafka_writer_lag`: lag above 5 000 messages for 5 minutes, warning. The fleet produces about
    80 lines a second, so that is a minute or two of lines.
  - `kafka_dead_letters`: anything in the DLQ, fires at once, warning. It resolves when the 72 h
    retention lets the message go, or when someone deletes it after a replay.
- **In the UI**, the rail's ingest card shows `via direct` or `via kafka`, with the writer's lag
  (amber past 5 000) and a DLQ count when there is one. The top-bar pastille turns amber when the
  lag is past 5 000. The figures come from `GET /api/collector/status`, field `pipeline`.

---

## 8. Running it

### Production: ks-5-canada

- Kafka 4.4.0 from the Apache tarball, in `/opt/kafka/current`, config in
  `/etc/kafka/server.properties`, data in `/var/lib/kafka/data`.
- Run by **systemd** (`kafka.service`, user `kafka`), not pm2: a JVM wants a clean shutdown and a
  restart policy, and the broker must come back on boot by itself. Heap 512 MB to 1 GB.
- Listens on `127.0.0.1:6902` (clients) and `127.0.0.1:6903` (KRaft controller) only. It is never
  exposed to the internet. Both ports are registered in Zeus.
- Installed and upgraded by `deploy/kafka/install.sh`. Topics are created by `deploy/kafka/topics.sh`
  (auto-creation is off). The version is pinned in `deploy/kafka/versions.sh`. See `DEPLOY.md`,
  section "Kafka".
- ks-b reaches it through `iknos-tunnel`: `-L 127.0.0.1:6902:127.0.0.1:6902`.

```bash
ssh ks-5-canada 'systemctl status kafka --no-pager'
```

### Locally: no Docker

```bash
pnpm --dir nest-api kafka:dev
```

This runs `deploy/kafka/dev.sh`: it downloads the same tarball into `.kafka/` (git-ignored), formats
the storage on first run, starts the broker in the foreground and creates the topics. It needs a Java
runtime (`brew install openjdk@21`). Stop it with Ctrl-C; wipe it with `rm -rf .kafka`.

Then start the API with `IKNOS_INGEST_TRANSPORT=kafka` in `nest-api/.env` to use it.

---

## 9. Hands-on: commands to try

The commands below are local. On ks-5, replace the `.kafka/...` path with `/opt/kafka/current/bin`.

```bash
cd ~/dev/iknos
KAFKA=.kafka/kafka_2.13-4.4.0/bin
```

**List the topics and their partitions:**

```bash
$KAFKA/kafka-topics.sh --bootstrap-server 127.0.0.1:6902 --describe --topic 'iknos\..*'
```

**Watch messages arrive, with key and headers:**

```bash
$KAFKA/kafka-console-consumer.sh --bootstrap-server 127.0.0.1:6902 --topic iknos.logs.v1 --property print.key=true --property print.headers=true
```

A console consumer with no `--group` gets a throwaway group, so it does not move the writer's offsets.

**See the writer group's offsets and lag, per partition:**

```bash
$KAFKA/kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:6902 --describe --group iknos-writer
```

The columns `CURRENT-OFFSET` (committed), `LOG-END-OFFSET` (high watermark) and `LAG` are the numbers
from section 1.

**Read the dead letters, with why they are there:**

```bash
$KAFKA/kafka-console-consumer.sh --bootstrap-server 127.0.0.1:6902 --topic iknos.logs.dlq.v1 --from-beginning --property print.headers=true
```

**Replay: make the writer read everything again.** Stop the API first: a group's offsets can only be
reset while none of its consumers is running.

```bash
$KAFKA/kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:6902 --group iknos-writer --topic iknos.logs.v1 --reset-offsets --to-earliest --execute
```

Start the API again. Every message in the topic is delivered again, and every row is skipped by
`INSERT IGNORE`: `iknos_kafka_writer_duplicates_total` climbs and `log_entry` does not change. That
is idempotency, seen with your own eyes. (Verified for IKN-116: 200 records replayed, 0 stored,
200 duplicates.)

**See Iknos's own metrics:**

```bash
curl -s http://127.0.0.1:6900/metrics
```

---

## 10. Switching a host to Kafka

The switch is per host, in its pm2 ecosystem file:

```js
env_production: {
  IKNOS_INGEST_TRANSPORT: "kafka",       // "direct" is the default
  IKNOS_KAFKA_BROKERS: "127.0.0.1:6902", // the default too
}
```

A change takes effect with `pm2 reload <app> --update-env`. No deploy is needed.

**Order matters** (ADR §9):

- **To `kafka`:** switch the **central host first**, so that the writer consumer is running before
  anyone publishes. Then switch the collectors.
- **Back to `direct`:** collectors first. Wait for the central writer's lag to reach 0, then switch
  the central host.

Mixed modes are safe. A `direct` collector keeps writing rows with a NULL `event_id` beside a central
host on `kafka`, and the file offsets in `ingest_offset` stay valid in both directions, because both
paths read and write the same table.

What changes for a user on `kafka`: `POST /api/ingest` answers after the **broker's ack**, not after
the MySQL commit. "Accepted" means durably in the log, queryable a moment later.

---

## 11. Glossary

| Word | Meaning |
|---|---|
| at-least-once | Every message arrives one or more times, never zero times. |
| idempotent | Doing it twice has the same effect as doing it once. |
| DLQ | Dead-letter queue: where messages that cannot be processed are set aside, so that the rest can move on. |
| backpressure | A slow downstream slowing down the upstream, here by pausing the tailer, instead of dropping data. |
| watermark | Low: the oldest kept offset. High: the next offset to be written. |
| replay | Resetting a group's offsets to read old messages again. |
| `event_id` | Iknos's deterministic 16-byte id per record; what makes duplicates harmless. |
| transport | `IKNOS_INGEST_TRANSPORT`: `direct` (Writer → MySQL) or `kafka` (publisher → broker → writer consumer). |

### Where to read next

- [ADR 0001](adr/0001-kafka-between-ingestion-and-storage.md): the decision, the rejected options
  (Redpanda, NATS, Kafka transactions, a broker on ks-b), and the full crash-point table.
- The code, in reading order: `nest-api/src/kafka/topics.ts`, `event-id.ts`, `messages.ts`,
  `publisher.ts`, `writer-loop.ts`, `retry.ts`, `lag.ts`, `kafka-lag.service.ts`, then
  `nest-api/src/issues/stream-coalesce.ts` and `grouper-loop.ts`.
- The tests show the guarantees one by one: `writer-loop.spec.ts`, `publisher.spec.ts`,
  `tailer.spec.ts`, `grouper-loop.spec.ts`, `stream-coalesce.spec.ts`.
