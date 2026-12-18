import { parsePromLine } from "@src/scrape/prometheus-parser";
import { describe, expect, it } from "vitest";
import { renderMetrics, SELF_METRIC } from "./metrics-text";

const samples = (text: string) =>
  text
    .split("\n")
    .map(parsePromLine)
    .filter((s) => s !== null);

describe("renderMetrics", () => {
  it("writes what Iknos's own scraper reads back", () => {
    const text = renderMetrics({
      transport: "kafka",
      lag: {
        writerLag: 12,
        grouperLag: 3,
        deadLetters: 0,
        logsEndOffset: 900,
        writerCommitted: 888,
        detail: null,
        readAt: new Date(),
      },
      writer: { stored: 5, duplicates: 1, deadLettered: 0, retries: 2 },
    });
    const names = samples(text).map((s) => [s.name, s.value]);
    expect(names).toContainEqual([SELF_METRIC.writerLag, 12]);
    expect(names).toContainEqual([SELF_METRIC.grouperLag, 3]);
    expect(names).toContainEqual([SELF_METRIC.deadLetters, 0]);
    expect(names).toContainEqual([SELF_METRIC.retries, 2]);
    expect(names).toContainEqual([SELF_METRIC.logsEndOffset, 900]);
    expect(names).toContainEqual([SELF_METRIC.writerCommitted, 888]);
    expect(samples(text).find((s) => s.name === SELF_METRIC.transport)?.labels).toEqual({ transport: "kafka" });
  });

  it("leaves out what it does not know, rather than writing zero", () => {
    const text = renderMetrics({ transport: "direct", lag: null, writer: null });
    expect(samples(text).map((s) => s.name)).toEqual([SELF_METRIC.transport]);
    const unread = renderMetrics({
      transport: "kafka",
      lag: {
        writerLag: null,
        grouperLag: null,
        deadLetters: null,
        logsEndOffset: null,
        writerCommitted: null,
        detail: null,
        readAt: null,
      },
      writer: null,
    });
    expect(unread).not.toContain(SELF_METRIC.writerLag);
  });
});
