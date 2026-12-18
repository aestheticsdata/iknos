"use client";

import { usePolledResource } from "@lib/usePolledResource";
import { INGEST_TEXT } from "@text/ingest";

import type { IngestKafka } from "@lib/interfaces/ingestKafkaTypes";

/** The broker is read every 15 s and the history moves by 5 minutes: thirty seconds is plenty. */
const INGEST_POLL_MS = 30_000;

/** The ingest page's reading (IKN-144). */
export const useIngestKafka = () =>
  usePolledResource<IngestKafka>("/collector/kafka", INGEST_POLL_MS, INGEST_TEXT.failed);
