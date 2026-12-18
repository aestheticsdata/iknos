/** Which way a figure moved against the previous period (IKN-130). */
export const TREND = { up: "up", down: "down", flat: "flat" } as const;

export type Trend = (typeof TREND)[keyof typeof TREND];

/** A change between two periods: `ratio` is null when the previous one had nothing to compare with. */
export type Variation = { ratio: number | null; trend: Trend };
