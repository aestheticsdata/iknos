import type { CommittedOffset, PartitionWatermark } from "./interfaces/kafkaTypes";

/**
 * A consumer group's lag on a topic, in messages (IKN-117): per partition, the next offset to be
 * written minus the group's committed one, summed.
 *
 * A partition the group has never committed on counts from its low watermark, which is where
 * `fromBeginning` starts it: everything still kept there is unread. A committed offset below the
 * low watermark (retention deleted what the group had not read: a loss, and the alert's job) counts
 * from the low watermark too, since that is all that is left to read.
 */
export function groupLag(watermarks: PartitionWatermark[], committed: CommittedOffset[]): number {
  const byPartition = new Map(committed.map((c) => [c.partition, c.offset]));
  let lag = 0n;
  for (const { partition, low, high } of watermarks) {
    const offset = byPartition.get(partition) ?? null;
    const from = offset === null || offset < low ? low : offset;
    if (high > from) lag += high - from;
  }
  return Number(lag);
}

/** Messages kept in a topic: what is still in the dead-letter topic, within its retention. */
export function keptMessages(watermarks: PartitionWatermark[]): number {
  return Number(watermarks.reduce((sum, { low, high }) => sum + (high > low ? high - low : 0n), 0n));
}
