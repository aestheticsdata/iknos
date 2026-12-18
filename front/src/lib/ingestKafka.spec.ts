import { describe, expect, it } from "vitest";
import { ingestHealth, KAFKA_STALE_MS, lagHealth, perSecond } from "./ingestKafka";
import { INGEST_HEALTH } from "./interfaces/ingestKafkaTypes";

import type { IngestKafka } from "./interfaces/ingestKafkaTypes";

const NOW = Date.UTC(2026, 11, 19, 0, 0);
const reading = (over: Partial<IngestKafka>) =>
  ({
    readAt: new Date(NOW - 5_000).toISOString(),
    writerLag: 0,
    deadLetters: 0,
    lagAlert: 5000,
    ...over,
  }) as IngestKafka;

describe("ingest health", () => {
  it("is down without a fresh broker reading", () => {
    expect(ingestHealth(reading({ readAt: null }), NOW)).toBe(INGEST_HEALTH.down);
    expect(ingestHealth(reading({ readAt: new Date(NOW - KAFKA_STALE_MS - 1).toISOString() }), NOW)).toBe(
      INGEST_HEALTH.down,
    );
  });

  it("lags from half the threshold, or on any dead letter", () => {
    expect(ingestHealth(reading({ writerLag: 2499 }), NOW)).toBe(INGEST_HEALTH.healthy);
    expect(ingestHealth(reading({ writerLag: 2500 }), NOW)).toBe(INGEST_HEALTH.lagging);
    expect(ingestHealth(reading({ deadLetters: 1 }), NOW)).toBe(INGEST_HEALTH.lagging);
  });

  it("tones the lag badge green, amber, red", () => {
    expect(lagHealth(0, 5000)).toBe(INGEST_HEALTH.healthy);
    expect(lagHealth(3000, 5000)).toBe(INGEST_HEALTH.lagging);
    expect(lagHealth(5001, 5000)).toBe(INGEST_HEALTH.down);
    expect(lagHealth(null, 5000)).toBe(INGEST_HEALTH.down);
  });

  it("turns a window total into a rate", () => {
    expect(perSecond(86_400, 86_400_000)).toBe(1);
    expect(perSecond(null, 1000)).toBeNull();
  });
});
