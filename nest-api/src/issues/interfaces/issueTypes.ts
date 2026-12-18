import type { Prisma } from "@generated/prisma/client";
import type { Exception } from "../coalesce";

/** One fingerprint's contribution from one pass or batch, folded before anything is written. */
export type PendingIssue = {
  fingerprint: string;
  service: string;
  type: string | null;
  message: string;
  culprit: string | null;
  level: number;
  levelName: string;
  firstTs: Date;
  lastTs: Date;
  count: number;
  /** The newest occurrence, kept for `issue.sample` and for the event rows. */
  sample: { ts: Date; traceId: string | null; stack: string | null; message: string };
};

/** What can write issues: the client itself, or a transaction of it. */
export type IssueDb = Prisma.TransactionClient;

/**
 * The last exception of a service in a partition, not counted yet because its stack may continue
 * in the next batch (IKN-118). `heldAt` is the wall clock when it was held, for the idle flush.
 */
export type HeldException = { exception: Exception; heldAt: number };

/** `coalesceStream`'s answer: what can be counted now, and what waits for the next batch. */
export type StreamGrouping = { closed: Exception[]; held: HeldException[] };

/** What the Kafka grouper's loop needs around it (IKN-118): MySQL, and the broker's offsets. */
export type GrouperPorts = {
  /**
   * In one MySQL transaction: keep the exceptions whose `event_id` was never counted, record their
   * ids, write their issues. Resolves to how many were new; the rest were already counted.
   */
  count: (exceptions: Exception[]) => Promise<number>;
  /** The next offset to read on this partition, committed to `iknos-grouper`. */
  commit: (partition: number, nextOffset: string) => Promise<void>;
};

/** What `mostWidespread` reads of an unresolved issue (IKN-133). */
export type WidespreadCandidate = {
  fingerprint: string;
  service: string;
  type: string | null;
  message: string;
  eventCount: number;
};
