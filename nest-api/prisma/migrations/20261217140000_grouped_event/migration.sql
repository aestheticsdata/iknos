-- IKN-118: the error records the Kafka grouper (`iknos-grouper`) has already counted, by event_id.
--
-- The grouper reads `iknos.logs.v1` at least once, so the same record can reach it twice: a batch
-- redelivered after a crash before its Kafka commit, or a line the producer re-published under the
-- same event_id after a crash before its file offset was written (ADR 0001 §6, rows 2–3). Issues
-- count occurrences, so a record seen twice must count once. In the same MySQL transaction as the
-- issue upserts, the grouper inserts the ids of the exceptions it is about to count and counts only
-- those that were not there yet.
--
-- Only the heads of grouped exceptions land here: errors, not every line. Partitioned by day on `ts`
-- and pruned on the log window like `issue_event`, so the table never outgrows the topic it guards
-- (72 h). The primary key carries `ts` for the reason `log_entry_event_id_ts_key` does: a partitioned
-- table's unique keys must include the partitioning column, and a record's `ts` never changes.
CREATE TABLE `grouped_event` (
    `event_id` BINARY(16) NOT NULL,
    `ts` DATETIME(3) NOT NULL,

    PRIMARY KEY (`event_id`, `ts`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
PARTITION BY RANGE (TO_DAYS(`ts`)) (
    PARTITION p_future VALUES LESS THAN MAXVALUE
);
