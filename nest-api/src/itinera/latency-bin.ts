import { LATENCY_BINS, LATENCY_MAX_MS } from "@contracts/itinera";
import { Prisma } from "@generated/prisma/client";

/** The latency bin of a line (`LATENCY_BINS` in the contract), `NULL` for a line without a duration. */
export const LATENCY_BIN = Prisma.sql`CAST(LEAST(${LATENCY_BINS - 1}, FLOOR(LN(GREATEST(duration_ms, 1)) * ${LATENCY_BINS} / LN(${LATENCY_MAX_MS}))) AS SIGNED)`;
