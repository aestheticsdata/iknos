import { describe, expect, it } from "vitest";
import { VERSION_METRIC } from "./interfaces/versionHeatmapTypes";
import { buildHeatmap, heatKey, versionChanges } from "./versionHeatmap";

import type { VersionColumn } from "./interfaces/aiRunTypes";

const measure = (value: number | null) => ({ value, n: value === null ? 0 : 10 });

const column = (version: string, model: string, over: Partial<VersionColumn>): VersionColumn => ({
  version,
  model,
  firstUs: 0,
  lastUs: 0,
  runs: 10,
  checksPassed: { hits: 0, total: 0 },
  approved: { hits: 0, total: 0 },
  rejected: { hits: 0, total: 0 },
  latencyP50Us: measure(null),
  latencyP95Us: measure(null),
  firstTokenMs: measure(null),
  tokensPerSecond: measure(null),
  tokensPerRun: measure(null),
  ...over,
});

const COLUMNS = [
  column("v2", "qwen", { firstUs: 30, runs: 40, checksPassed: { hits: 9, total: 10 } }),
  column("v1", "qwen", { firstUs: 10, runs: 20, checksPassed: { hits: 5, total: 10 } }),
  column("v1", "llama", { firstUs: 20, runs: 10 }),
];

describe("buildHeatmap", () => {
  it("orders prompts and models by first run, and maps pass rate straight to opacity", () => {
    const map = buildHeatmap(COLUMNS, VERSION_METRIC.passRate);
    expect(map.prompts).toEqual(["v1", "v2"]);
    expect(map.models).toEqual(["qwen", "llama"]);
    expect(map.cells.get(heatKey("v2", "qwen"))?.intensity).toBe(0.9);
    expect(map.cells.get(heatKey("v1", "llama"))?.intensity).toBeNull();
    expect(map.cells.has(heatKey("v2", "llama"))).toBe(false);
  });

  it("scales other metrics to the grid's maximum", () => {
    const map = buildHeatmap(COLUMNS, VERSION_METRIC.runs);
    expect(map.cells.get(heatKey("v2", "qwen"))?.intensity).toBe(1);
    expect(map.cells.get(heatKey("v1", "qwen"))?.intensity).toBe(0.5);
  });
});

describe("versionChanges", () => {
  it("says what changed against the previous pair", () => {
    expect(versionChanges(COLUMNS).map((change) => change.changed)).toEqual([
      { prompt: true, model: true },
      { prompt: false, model: true },
      { prompt: true, model: true },
    ]);
  });
});
