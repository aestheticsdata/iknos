# ADR 0001 — Kafka between ingestion and storage

- **Status:** accepted, 2026-12-17
- **Ticket:** IKN-113, for the epic IKN-112 (M5)
- **Followed by:** IKN-114 (broker), IKN-115 (producer), IKN-116 (writer consumer), IKN-117 (DLQ, lag),
  IKN-118 (grouper and replay, §11), IKN-119 (the proof)

## Context

Today one process reads and stores, in line. A `Source` (pm2 files, nginx files) feeds the `Tailer`, which
hands `Chunk`s (records plus the file offset that covers exactly them) to the `Writer`. The `Writer`
commits the rows **and** the offset in one MySQL transaction (`persistBatch`, `nest-api/src/ingest/writer.ts`),
then emits each row on the `LogBus` for the SSE live tail. `POST /api/ingest` writes straight through with
the same `persistBatch` and emits after the commit. The grouper and the alert engine poll committed rows
on their own intervals.

Since IKN-122 there are two hosts. The central process runs on **ks-5-canada**, beside MySQL 8.4 and
Redis. A collector on **ks-b** writes into ks-5's MySQL through the `iknos-tunnel` SSH forwards. It
publishes its committed lines on a Redis channel (`stream/log-relay.ts`) so that they reach the
central live tail.

The guarantee that matters is "no loss, no duplicate". Today we get it for free: the rows and the
offset share a transaction, so a crash re-reads exactly the bytes whose rows never landed. Putting
a broker in the middle breaks that transaction in two. This ADR says how we rebuild the guarantee.

## Decision

### 1. Kafka, and not a job queue

At one user and ~5 M lines a day, a job queue (BullMQ on the Redis we already run) would be enough
to move lines from a reader to a writer. We choose Kafka for three things a job queue does not do:

- **Replay.** A queue deletes a job once it is done. A log keeps the record for its retention.
  To rebuild issues after a fingerprint or coalesce rule changes, we reset the grouper's consumer
  group and read the history again.
- **Independent consumer groups.** Storage and grouping read the same records at their own pace,
  each with its own offset. A slow MySQL no longer backs up into reading the files.
- **Order per key.** Records with the same key stay in order inside one partition. `coalesce`
  needs that order to rejoin a multi-line exception.

The other reason is plain: learning to run a broker and to keep delivery guarantees across a
process boundary is the point of M5. Both reasons are true, and the ADR states both.

### 2. Where the broker runs: ks-5-canada

The broker runs on **ks-5-canada**, the central host, not on ks-b as the first draft of IKN-114
said. That draft came before IKN-122.

- The broker's main consumer is the writer, and the writer runs beside MySQL. A broker on ks-b would
  put the tunnel between the writer and the broker, and keep it between the writer and MySQL.
- Measured on 2026-12-17: ks-5 has 24 GB of memory available and 376 GB of free disk; ks-b has
  16 GB available and 38 GB of free disk (64% used). The 1.5 GB budget fits on either host, but
  72 hours of retention belongs on the large disk.
- ks-b's collector produces through `iknos-tunnel`, with one more forward: `-L 6902:127.0.0.1:6902`.
  The single broker advertises `127.0.0.1:6902` (Iknos's 6900 block in Zeus's registry, not Kafka's default 9092; the controller is on 6903), and that address is correct on both ends,
  because the tunnel keeps the port number. This works only with one broker. It is fine here:
  multi-broker is out of scope.
- `listeners` are bound to 127.0.0.1 on ks-5. The broker is never exposed, and nginx never
  proxies it.

**systemd, not pm2, for the broker.** A JVM wants a controlled shutdown (`SIGTERM`, then time to
flush and close its logs) and a restart policy with backoff. A `kafka.service` unit under a
dedicated `kafka` user gives both. It starts on boot without depending on `pm2 resurrect`, which
matters: the done-criterion of IKN-114 is surviving a reboot. The Iknos processes stay under pm2.

### 3. Topology

| Item | Value |
|---|---|
| Topic | `iknos.logs.v1`, 6 partitions, replication factor 1 |
| Key | the record's `service` (ECS `service.name`) |
| Dead letters | `iknos.logs.dlq.v1`, 1 partition, same retention |
| Consumer groups | `iknos-writer` (IKN-116), `iknos-grouper` (IKN-118) |
| Retention | `retention.ms` = 72 h, and `retention.bytes` per partition as a disk cap |
| Topic creation | `auto.create.topics.enable=false`; topics come from `deploy/kafka/topics.sh` (versioned) |
| Broker | Kafka 4.x from the Apache tarball, KRaft, one node that is broker and controller |
| Heap | `-Xms512m -Xmx1g`, about 1.5 GB RSS budgeted |

**The replay window is the retention.** A replay can rebuild issues only from the last 72 hours.
Anything older is still in MySQL, but it is not in the topic.

The `.v1` suffix is the contract. A breaking change to the message shape creates `.v2` and runs
both topics side by side. We never rewrite a topic in place.

### 4. The message

The value is the `LogRecord` as JSON, **already parsed on the producer side**. `ts`, the level and
the promoted columns are decided once, where the line was read. This matters for idempotency: the
parser falls back to `new Date()` when a line has no timestamp (`parser.ts`). If the consumer
parsed again on every redelivery, it would stamp a different `ts` each time, and the row would no
longer be the same row.

The headers carry `event-id`, `host` (the collector's `IKNOS_HOST_LABEL`) and `source` (`pm2`,
`nginx` or `http`).

### 5. The delivery contract: at-least-once, made idempotent

Each record carries a **deterministic `event_id`**. Every hop may deliver a record twice, but
never zero times, and the last hop turns duplicates into no-ops.

**`event_id`** = the first 16 bytes of SHA-256 over a source-specific string, stored as
`BINARY(16)`:

- **File sources:** `file|<host>|<dev>|<inode>|<byte offset of the record's first line>`.
  - The host is part of the input because since IKN-122 two hosts can share a device and inode
    number.
  - A record folded from a stack trace (`foldStackLines`) takes the offset of its first line.
  - Today the `Tailer` reports one offset per chunk. IKN-115 must carry each line's start offset
    through the `LineBuffer` and the fold.
  - The input is stable across restarts, because `ingest_offset` puts the reader back on the same
    byte. It is stable across rotation too: a rotated file has a new inode.
- **`POST /api/ingest`:** `http|<service>|<event.id>` when the client sends ECS `event.id`.
  Otherwise the server draws a random UUID per event. Without an id from the client, a retried
  POST is a new event. This path is at-least-once only, and it is documented that way; the
  client can opt into dedup by sending `event.id`.

**Storage.** `log_entry` gains a nullable column `event_id BINARY(16)` and `UNIQUE (event_id, ts)`.
The unique key has to include `ts`, because MySQL requires every unique key of a partitioned table
to contain the partitioning column. That is safe here: `ts` is fixed in the message (§4), so a
redelivered record carries the same `(event_id, ts)`. NULLs do not collide, so rows from the
`direct` path keep inserting as they do today. The consumer inserts with `createMany({ skipDuplicates: true })`
(`INSERT IGNORE`). `IGNORE` would also hide truncation errors, but the writer already clamps every
column before the insert (`toRow`), so only the duplicate case is left for it to ignore.

### 6. What replaces the single transaction

There are two commits now, each on its own side of the broker, and each is ordered so that it can
only run behind the data, never ahead of it:

- **Producer:** the file offset (`ingest_offset`) is written **after the broker has acked** every
  record it covers. The producer settings are `acks=all` and `enable.idempotence=true`.
- **Consumer:** the Kafka offset is committed **after the MySQL transaction** that inserted the
  records. `enable.auto.commit=false`.

What happens at each crash point:

| # | Where it stops | What happens next | Result |
|---|---|---|---|
| 1 | Line read, not yet sent | `ingest_offset` has not moved; the line is re-read | nothing lost |
| 2 | Sent, broker did not ack | Not acked, so the offset has not moved; re-read and re-sent | a duplicate in the topic at most, absorbed in §5 |
| 3 | Acked, offset not yet written | Re-read from the old offset and re-published | a duplicate in the topic, absorbed in §5 |
| 4 | Offset written | Reading resumes after it | nothing to do |
| 5 | Consumer in the MySQL transaction | Rolled back; the Kafka offset is not committed; redelivered | nothing lost |
| 6 | MySQL committed, Kafka offset not yet | Redelivered; `INSERT IGNORE` skips the rows | no duplicate row |
| 7 | Broker down | Unacked records are capped; once the cap is hit the tailer **stops reading** (§7) | nothing lost unless rotation outruns the outage |
| 8 | MySQL down | The consumer stops polling and commits nothing; lag grows in the topic | nothing lost within retention (72 h) |

The guarantee does not hold in two places, and the ADR names them:

- An outage longer than pm2-logrotate's window on a file: the tailer follows the live file, so
  lines rotated out while unread are lost. Today the same thing happens if MySQL is down that long.
- A backlog older than the 72 h retention. The consumer-lag alert (IKN-117) exists so that this
  never happens silently.

### 7. Backpressure: the file is the buffer

Today the `Writer` drops lines once 20 000 records are queued (`MAX_QUEUED_RECORDS`). It does that
because MySQL is the only place to put them, and memory is the only thing left to protect.

With Kafka there is a better buffer: the log file on disk. In `kafka` mode, when the unacked
records reach the cap, the tailer **pauses** and reads no further until the broker catches up. It
does not drop. The file holds the lines, and `ingest_offset` says where to resume.

The `dropped` counter keeps its meaning (lines thrown away). It should stay at zero in `kafka`
mode, and a nonzero value is a bug.

### 8. Live tail

The invariant stays: **never show a line that a rollback un-writes.**

The `LogBus` is fed by the writer consumer **after its MySQL commit**, never straight from the
topic. A redelivered record may show twice on a tail that was already open. That is a cosmetic
duplicate on one screen, never a stored one, and we accept it.

In `kafka` mode the central writer consumes the lines of every host, so it emits ks-b's lines
itself. The Redis relay (`LogRelayPublisher` and `LogRelaySubscriber`) is then needed only for
`direct` collectors. It stays in place until the `direct` path is retired, which is not planned.

### 9. Fallback: `IKNOS_INGEST_TRANSPORT`

Declared once:

```ts
export const INGEST_TRANSPORT = { direct: "direct", kafka: "kafka" } as const;
export type IngestTransport = (typeof INGEST_TRANSPORT)[keyof typeof INGEST_TRANSPORT];
```

- **`direct`** (the default) is today's path, untouched: `Writer` → `persistBatch` in one
  transaction.
- **`kafka`** replaces the `Writer` with a producer on every host. On the central host it also
  starts the `iknos-writer` consumer.

Each host's ecosystem file sets the switch, and a change is a `pm2 reload … --update-env`, not a
deploy. Mixed modes are safe: a `direct` collector writes rows with a NULL `event_id`, beside a
central host on `kafka`.

**Order of switching.**

- **To `kafka`:** the central host first, so that its consumer is running, then the collectors.
- **Back to `direct`:** the collectors first, then let the central consumer drain (its lag reaches
  0), then the central host.

Either way the file offsets in `ingest_offset` stay valid, because both paths read and write the
same table.

### 10. Client library

We use **`@confluentinc/kafka-javascript`** (Apache 2.0, librdkafka underneath, with a
KafkaJS-compatible API). We do not use `kafkajs`: it has had no release since 2023, and Kafka 4.0
dropped the old protocol versions it relies on (KIP-896). The cost is a native module. It ships
prebuilt binaries for linux-x64 (both servers) and darwin-arm64 (the laptop). The `node:24` CI
image needs no toolchain.

### 11. The grouper on the stream (IKN-118, recorded 2026-12-17)

**Outcome: `coalesce` works on the stream, so the grouper consumes the topic.** On `kafka`, the
`iknos-grouper` consumer group reads `iknos.logs.v1` and writes `issue` and `issue_event`. The table
pass stays for rows written without an `event_id`, those of a collector still on `direct`, and is
the only grouper on a host on `direct`.

**What the table pass's settle lag was protecting against.** `GrouperService` reads `log_entry` only
up to `now − SETTLE_MS` (30 s), behind a `(ts, id)` high-water mark. Rows reach the table in batches,
from several files, stamped with the app's own clock. A row can therefore be committed *behind* a
watermark that has already passed its `ts`. The settle lag waits until nothing can still land
there. It covers two things:

1. **Completeness:** a stack's header and frames, written in the same breath, are all in the window
   before `coalesce` sees them.
2. **A monotone cursor:** nothing is skipped, and nothing is read twice.

**Why Kafka ordering covers both.**

- **The cursor is the offset, not `ts`.** A partition is append-only and read in offset order, so
  there is nothing "behind" to wait for. The settle lag goes, and an error becomes an issue within a
  batch instead of 30 to 45 s later.
- **The key is the service.** All of a service's records are in one partition, in the order the
  collector read its file, which is the order `coalesce` needs. Since IKN-75, stacks are also
  already folded into one record at read time, when they fit in one read chunk.
- **What Kafka does not give is batch boundaries:** a batch can end between a header and its frames.
  `coalesceStream` holds each service's last exception until the next batch, or until `HOLD_MS`
  (2 s) has passed with nothing to join it. The committed offset never moves past a held
  exception, so a restart re-reads it.

**Idempotency on `event_id`.** The stream is at-least-once. A batch is redelivered after a crash
before its commit; a line is re-published under the same `event_id` after a crash before its file
offset was written (§6, rows 2–3). Issues count occurrences, so either would count twice.

- `grouped_event (event_id, ts)` records the head of every exception counted, in the **same MySQL
  transaction** as the `issue` upserts and `issue_event` rows.
- The ids already there are not counted again, and a rollback leaves them uncounted too.
- The table is partitioned by day and pruned on the log window. It guards a 72 h topic.
- An offset fence stored in MySQL was considered and rejected: it misses the producer's re-publish,
  which arrives at a *new* offset.

**Failures.**

- Transient errors are retried with `retry.ts`'s backoff, and nothing is committed meanwhile.
- After `MAX_BATCH_ATTEMPTS`, a batch whose grouping keeps failing is given up and committed, with a
  line on stderr. Issues are derived data: every row is still in `log_entry`, and a rebuild
  recounts it.

**Replay: `pnpm issues:rebuild`.**

1. The command stops the grouper consumer.
2. It truncates `issue`, `issue_event` and `grouped_event`.
3. It deletes the `iknos-grouper` group. The broker refuses to reset the offsets of a group with a
   member, and a group that no longer exists starts from the earliest offset.
4. It starts the consumer again.

It runs in the API process, through `POST /internal/issues/rebuild`. The route answers on loopback
only: the vhost sends `/internal` to the front, and a proxied request is refused.

**Limits:**

- A replay reaches back as far as the topic's retention, **72 h**. Older issues are gone after a
  rebuild.
- **Triage is lost:** an issue that was resolved or ignored comes back unresolved.
- Rows written on `direct` (NULL `event_id`) are not in the topic, so a rebuild does not regroup
  them. It is meant for a fleet that is all on `kafka`.

## Rejected

- **Redpanda.** It is under the BSL, not an open-source licence. Compatible with Kafka, but not
  free in the sense this project requires.
- **NATS JetStream.** Lighter and a good fit for this volume, but M5 is about Kafka.
- **Docker.** Against the project rule. The broker runs from the tarball under systemd.
- **Kafka transactions / exactly-once.** A Kafka transaction does not span MySQL. Reading and
  writing inside one Kafka transaction does not make the MySQL insert atomic with the offset
  commit. An idempotent consumer is simpler, and it is honest about where the guarantee comes from.
- **A broker on ks-b.** See §2. It was the first draft, and it predates IKN-122.
- **Dropping under backpressure in `kafka` mode.** See §7. The broker gives us a durable buffer,
  and throwing lines away in front of it would waste it.

## Consequences

- Migration: `log_entry.event_id BINARY(16) NULL` and `UNIQUE (event_id, ts)`. Adding a unique
  index to a partitioned table rebuilds it, so the migration runs at a quiet hour. The table is
  pruned to three days, so the rebuild stays small.
- One more process to run and watch on ks-5, about 1.5 GB of memory, and a port in Zeus's registry.
- The ks-b tunnel grows one forward, and a tunnel outage now stalls ks-b's ingestion (§6, row 7)
  instead of failing its writes. Same visible result, no loss.
- In `kafka` mode, `POST /api/ingest` answers after the **broker ack**, not after the MySQL
  commit. "Accepted" then means stored durably in the log, queryable a moment later. The response
  shape does not change.
