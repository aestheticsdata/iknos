/** One `alert_state_change` row with its alert's identity (IKN-134). */
export type AlertChange = {
  alertId: number;
  ts: Date;
  fromState: string | null;
  toState: string;
  severity: string;
  title: string;
};

/** The window a timeline or a series covers. */
export type TimelineBounds = { from: Date; to: Date };

/** Which changes a read takes: one alert's, one service's, or every one. */
export type ChangeScope = { alertId?: number; service?: string };

/** One rule's footprint in the alert table, as `AlertsService.ruleActivity` reads it. */
export type RuleActivity = {
  ruleKey: string;
  services: string | null;
  lastFiredAt: Date | null;
  firing: bigint | number;
};
