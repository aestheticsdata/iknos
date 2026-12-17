-- IKN-116 — the writer consumer's idempotency key (ADR 0001 §5).
--
-- `event_id` is the first 16 bytes of SHA-256 over where a record came from: file, host, device,
-- inode and the byte its first line starts at, or a posted event's `event.id`. Kafka delivers at
-- least once; this key turns every redelivery and every replay into a no-op (INSERT IGNORE).
--
-- Why `(event_id, ts)` and not `event_id` alone: `log_entry` is partitioned by RANGE (TO_DAYS(ts)),
-- and MySQL requires every unique key of a partitioned table to contain all the columns of the
-- partitioning expression. Adding `ts` does not weaken the dedup: the producer parses the line and
-- fixes `ts` in the message before publishing (the parser's `new Date()` fallback for a line with
-- no time runs once, there), so a redelivered record carries the same `ts` as the first delivery,
-- and the pair collides exactly when the event does.
--
-- NULL for every row from the direct path, which writes no id: NULLs never collide in a unique key,
-- so those rows insert as they always have. The table holds IKNOS_RETENTION_DAYS of partitions, so
-- building the index is quick; it runs in place.

ALTER TABLE `log_entry`
  ADD COLUMN `event_id` BINARY(16) NULL,
  ADD UNIQUE INDEX `log_entry_event_id_ts_key` (`event_id`, `ts`);
