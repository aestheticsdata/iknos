/**
 * A series summed into buckets `factor` times wider, oldest first: sixty minutes into twenty bars of
 * three minutes for the rail (IKN-86), where sixty bars would be a pixel each. A trailing remainder
 * is its own, shorter bucket rather than being dropped, so the newest data is never the part that
 * goes missing.
 */
export const foldSum = (values: readonly number[], factor: number): number[] => {
  const size = Math.max(1, Math.floor(factor));
  const folded: number[] = [];
  for (let start = 0; start < values.length; start += size) {
    folded.push(values.slice(start, start + size).reduce((sum, value) => sum + value, 0));
  }
  return folded;
};
