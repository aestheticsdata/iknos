"use client";

import { useSelectedService } from "@lib/chassisState";
import { ALERTS_POLL_MS } from "@lib/useAlerts";
import { usePolledResource } from "@lib/usePolledResource";
import { ALERTS_TEXT } from "@text/alerts";

import type { AlertRuleRow, AlertSeries, AlertTimeline } from "@lib/interfaces/alertScreenTypes";

/** The 7-day firing timeline, scoped by the rail like the list (IKN-134). */
export const useAlertTimeline = () => {
  const [service] = useSelectedService();
  const url = service === null ? "/alerts/timeline" : `/alerts/timeline?service=${encodeURIComponent(service)}`;
  return usePolledResource<AlertTimeline>(url, ALERTS_POLL_MS, ALERTS_TEXT.failed);
};

/** The registered rules; read only when the Rules tab is open. */
export const useAlertRules = (active: boolean) =>
  usePolledResource<AlertRuleRow[]>(active ? "/alerts/rules" : null, ALERTS_POLL_MS, ALERTS_TEXT.failed);

/** One alert's last 24 h, for its card's chart. */
export const useAlertSeries = (id: number) =>
  usePolledResource<AlertSeries>(`/alerts/${id}/series`, ALERTS_POLL_MS, ALERTS_TEXT.failed);
