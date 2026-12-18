import type { AlertRow } from "@lib/alertTypes";
import type { AlertSeries, SilenceDuration } from "@lib/interfaces/alertScreenTypes";

export type AlertScreenCardProps = {
  alert: AlertRow;
  now: number;
};

export type AlertSeriesChartProps = {
  alert: AlertRow;
  series: AlertSeries | null;
};

export type SilenceMenuProps = {
  onSilence: (duration: SilenceDuration) => void;
};

export type AlertsEmptyProps = {
  message: string;
  /** The firing tab: nothing firing is good news. */
  good: boolean;
  onSeeRules: () => void;
};

export type AlertsTabButtonProps = {
  active: boolean;
  onPick: () => void;
  children: React.ReactNode;
} & Omit<React.ComponentPropsWithoutRef<"button">, "onClick">;
