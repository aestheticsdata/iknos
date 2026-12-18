import type { CollectorStorage } from "@lib/collectorTypes";
import type { HostGauge, HostThresholds } from "@lib/interfaces/hostTypes";

export type StoragePanelProps = {
  storage: CollectorStorage;
};

export type HostCardProps = {
  host: string;
};

export type DiskBarProps = {
  gauge: HostGauge;
  thresholds: HostThresholds;
};
