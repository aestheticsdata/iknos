"use client";

import { usePolledResource } from "@lib/usePolledResource";
import { SIGNALS_POLL_MS } from "@lib/useServiceView";
import { useSlidingBounds } from "@lib/useSlidingBounds";
import { METRICS_TEXT } from "@text/metrics";

import type { FleetRouteList } from "@lib/interfaces/fleetRoutesTypes";
import type { RangeKey } from "@lib/timeRange";

/** Every scraped service's routes over the chassis range (IKN-135). */
export const useFleetRoutes = (range: RangeKey) => {
  const bounds = useSlidingBounds(range, SIGNALS_POLL_MS);
  const url = `/routes?from=${encodeURIComponent(bounds.from)}&to=${encodeURIComponent(bounds.to)}`;
  return usePolledResource<FleetRouteList>(url, null, METRICS_TEXT.failed, range);
};
