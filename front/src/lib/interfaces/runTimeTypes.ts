/** One part of a model call's time (IKN-132), each read from what the span carries. */
export const TIME_PART = { load: "load", firstToken: "firstToken", generation: "generation" } as const;

export type TimePart = (typeof TIME_PART)[keyof typeof TIME_PART];

export type TimeSegment = { part: TimePart; ms: number };
