import type { AiRunCharts, AiRunKpis } from "@lib/interfaces/aiRunTypes";

export type RunKpisProps = {
  kpis: AiRunKpis;
  runsPerDay: number[];
};

export type RunChartsProps = {
  charts: AiRunCharts;
};

export type FilterSelectOption = { value: string; label: string };

export type FilterSelectProps = {
  label: string;
  value: string | null;
  options: FilterSelectOption[];
  onChange: (value: string | null) => void;
  testId: string;
};
