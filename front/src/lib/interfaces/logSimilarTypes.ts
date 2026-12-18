import type { Meta } from "@lib/logTypes";

/** Restated from `nest-api/src/contracts/log-similar.ts` (IKN-129). */
export type SimilarBucket = {
  t: string;
  count: number;
};

export type LogSimilar = {
  service: string;
  bucketMs: number;
  buckets: SimilarBucket[];
  total: number;
  meta: Meta;
};
