import { HBarList } from "@components/charts/kit/HBarList";
import { formatCount } from "@lib/format";
import { bucketLabel, bucketShares, bucketTone, formatShare } from "@lib/metricsFormat";
import { TONE_COLOR } from "@lib/toneInk";
import { METRICS_TEXT } from "@text/metrics";
import { DetailCard } from "./DetailCard";

import type { LatencyBucket } from "@lib/metricsTypes";

/**
 * Where the route's requests landed, one row per **scraped** bucket (IKN-23 §2–3).
 *
 * The mockup draws four round bins — `<50ms`, `50–200ms`, `200ms–1s`, `>1s` — and the ticket says
 * why the view does not: a count between two bounds cannot be split across a third that was never
 * measured. The rows are prom-client's bounds as configured, and they change when it does.
 */
export const LatencyDistribution = ({ buckets, thresholdMs }: LatencyDistributionProps) => {
  const shares = bucketShares(buckets);
  const empty = shares.every((share) => share === null);

  return (
    <DetailCard
      kicker={METRICS_TEXT.distribution}
      testId="latency-distribution"
    >
      {empty ? (
        <p className="text-row text-slate-500">{METRICS_TEXT.distributionEmpty}</p>
      ) : (
        <HBarList
          items={buckets.map((bucket, index) => ({
            label: bucketLabel(bucket),
            value: shares[index] ?? 0,
            color: TONE_COLOR[bucketTone(bucket, thresholdMs)],
            hint: METRICS_TEXT.bucketHint(bucketLabel(bucket), formatCount(bucket.count)),
          }))}
          formatValue={(share) => formatShare(Number(share))}
          className="gap-2"
        />
      )}
    </DetailCard>
  );
};

type LatencyDistributionProps = {
  buckets: LatencyBucket[];
  thresholdMs: number;
};
