import type { FailurePattern, QualityKpis } from "@lib/interfaces/aiRunTypes";

export type QualityKpiCardsProps = {
  kpis: QualityKpis;
  failures: FailurePattern[];
};

export type MostFailedGatesProps = {
  failures: FailurePattern[];
};
