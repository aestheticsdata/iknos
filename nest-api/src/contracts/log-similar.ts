import type { Meta } from "./meta";

/** One hour of the same message (IKN-129). */
export type SimilarBucket = {
  t: string;
  count: number;
};

/**
 * "Same message · 24 h" in the log detail panel (IKN-129): the lines of the same service whose
 * message normalises to the same text as this one — numbers, hex and UUIDs taken out, as the issue
 * fingerprint does — per hour over the last day.
 */
export type LogSimilar = {
  service: string;
  bucketMs: number;
  buckets: SimilarBucket[];
  total: number;
  meta: Meta;
};
