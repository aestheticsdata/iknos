import type { Source } from "../source";

/** What one host's collector reads, and the host label its offsets are stored under (IKN-122). */
export type CollectorSpec = { sources: Source[]; host: string };
