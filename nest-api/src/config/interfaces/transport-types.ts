import type { INGEST_TRANSPORT } from "../transport";

export type IngestTransport = (typeof INGEST_TRANSPORT)[keyof typeof INGEST_TRANSPORT];
