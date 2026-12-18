"use client";

import { fleetRouteParam, parseFleetRouteParam } from "@lib/fleetRoutes";
import { ROUTE_SORT } from "@lib/interfaces/fleetRoutesTypes";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import type { FleetRouteKey } from "@lib/interfaces/fleetRoutesTypes";

const REPLACE = { history: "replace" } as const;

/** The open route, `?endpoint=service METHOD /route` (IKN-135). */
export const useSelectedFleetRoute = (): [FleetRouteKey | null, (next: FleetRouteKey | null) => void] => {
  const [value, setValue] = useQueryState("endpoint", parseAsString.withOptions(REPLACE));
  return [parseFleetRouteParam(value), (next) => void setValue(next === null ? null : fleetRouteParam(next))];
};

export const useRouteSort = () =>
  useQueryState(
    "sort",
    parseAsStringLiteral(Object.values(ROUTE_SORT)).withDefault(ROUTE_SORT.p95).withOptions(REPLACE),
  );

export const useRouteServiceFilter = () => useQueryState("svc", parseAsString.withOptions(REPLACE));

export const useRouteMethodFilter = () => useQueryState("method", parseAsString.withOptions(REPLACE));
