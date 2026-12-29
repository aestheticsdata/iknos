# The memory alert (IKN-155)

## Why

ks-5-canada runs many apps, message brokers (Kafka, RabbitMQ) and, at times, CI jobs that may take 3 GB each. When a Linux
server has no memory left, it kills a program, and not always the one at fault. This alert says so before that happens.

## What it watches

Every minute, for each server that Iknos samples (ks-b and ks-5-canada), the share of memory in use.

"In use" means the total minus what Linux says is **available**. Linux fills free memory with copies of files to go faster,
and gives it back as soon as a program asks: that part does not count as used. `free -m` shows it in the `available` column.

| Level | Line | On a 31 GB server |
|---|---|---|
| Warning | above 75 % | less than about 8 GB available: room for two CI jobs at most |
| Critical | above 90 % | less than about 3 GB available: one CI job could be too many |

The line must stay crossed for **5 minutes**, so one short peak raises nothing. The alert closes by itself.

The lines are in `nest-api/src/alerts/thresholds.ts` (`MEMORY_WARN_PCT`, `MEMORY_CRITICAL_PCT`, `MEMORY_FOR_MS`). The rule is in
`nest-api/src/alerts/rules/memory-usage.ts`.

## Where it shows

On the Alerts page, and as the colour of the server's badge and card. **Iknos sends no message**: neither e-mail nor phone
notification. Somebody has to look.

## What to do when it fires

1. See who uses the memory. Programs, the biggest first: `ps -eo rss,user,comm --sort=-rss | head -15`
2. Containers, with the limit of each: `docker stats --no-stream`
3. A container named `operon-…` is a CI job: wait for it to end.
4. A program that keeps growing is a leak: restart that one, then open a ticket.
5. Nothing stands out: too much is running. Move an app to the other server, or lower a limit.

## Kafka and RabbitMQ

Each broker has its own limit, so one that uses too much stops itself rather than its neighbours. On 2026-12-29, Cartwell's
Kafka used 442 MB of its 1 GB, and its RabbitMQ 141 MB of its 512 MB.

Not built yet (IKN-156): telling the apps that use Kafka, so that they pause what can wait. Payments would never be paused.
