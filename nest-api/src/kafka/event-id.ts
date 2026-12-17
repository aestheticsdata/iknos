import { createHash, randomUUID } from "node:crypto";

import type { FilePosition } from "./interfaces/kafkaTypes";

/**
 * A record's deterministic id (ADR 0001 §5): the first 16 bytes of SHA-256 over where it came from.
 * The writer consumer inserts with `UNIQUE (event_id, ts)`, so a record delivered twice is stored
 * once. That is the whole of "no duplicate" once a transaction no longer spans reading and storing.
 */
export const EVENT_ID_BYTES = 16;

const digest = (input: string): Buffer => createHash("sha256").update(input).digest().subarray(0, EVENT_ID_BYTES);

/**
 * A line read from a file. The same bytes at the same place give the same id after any restart,
 * because `ingest_offset` puts the reader back on the same byte. A rotated file has a new inode, so
 * identical lines in it get new ids. The host is in it because two hosts can share a device and an
 * inode number (IKN-122).
 */
export function fileEventId(at: FilePosition): Buffer {
  return digest(`file|${at.host}|${at.dev}|${at.inode}|${at.start}`);
}

/**
 * A posted event. With the client's ECS `event.id`, a retried POST is the same event. Without one,
 * a random id: at-least-once, documented as such (ADR 0001 §5).
 */
export function httpEventId(service: string, clientId: string | null): Buffer {
  return digest(clientId === null ? `random|${randomUUID()}` : `http|${service}|${clientId}`);
}
