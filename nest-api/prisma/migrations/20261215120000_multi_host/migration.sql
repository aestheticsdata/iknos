-- IKN-122 — one Iknos, several hosts. Each host's collector tags what it reads with its
-- IKNOS_HOST_LABEL. Every row written before this was ks-b's, hence the default.
--
-- `host_sample` and `process_sample` are partitioned: ADD COLUMN at the end is INSTANT on MySQL 8.
-- `ingest_offset` is small (one row per tailed file): its primary key becomes (host, file_path).

ALTER TABLE `service` ADD COLUMN `host` VARCHAR(64) NOT NULL DEFAULT 'ks-b';

ALTER TABLE `host_sample` ADD COLUMN `host` VARCHAR(64) NOT NULL DEFAULT 'ks-b', ADD COLUMN `cores` INTEGER NULL;
CREATE INDEX `host_sample_host_ts_idx` ON `host_sample`(`host`, `ts`);

ALTER TABLE `process_sample` ADD COLUMN `host` VARCHAR(64) NOT NULL DEFAULT 'ks-b';

ALTER TABLE `ingest_offset` ADD COLUMN `host` VARCHAR(64) NOT NULL DEFAULT 'ks-b',
  DROP PRIMARY KEY,
  ADD PRIMARY KEY (`host`, `file_path`);
