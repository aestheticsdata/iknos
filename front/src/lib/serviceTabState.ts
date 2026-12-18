"use client";

import { SERVICE_TAB } from "@lib/interfaces/serviceViewTypes";
import { parseAsStringLiteral, useQueryState } from "nuqs";

/** The service page's tab, in the URL (IKN-142). */
export const useServiceTab = () =>
  useQueryState(
    "tab",
    parseAsStringLiteral(Object.values(SERVICE_TAB))
      .withDefault(SERVICE_TAB.overview)
      .withOptions({ history: "replace" }),
  );
