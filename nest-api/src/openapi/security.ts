import { PUBLIC_EXTENSION } from "@auth/public.decorator";

import type { OpenAPIObject } from "@nestjs/swagger";

export const SECURITY = { session: "session", csrf: "csrf" } as const;

const SAFE_METHODS = new Set(["get", "head", "options"]);

/**
 * Every operation gets the security the global `SessionGuard` actually applies (IKN-120): none on a
 * `@Public()` route (each documents its own scheme), the `iknos.sid` cookie on the rest, plus the
 * `x-csrf-token` header on an unsafe verb. Derived from the decorator, never written per route, so
 * the document and the guard cannot disagree.
 */
export function applySecurity(doc: OpenAPIObject): OpenAPIObject {
  for (const item of Object.values(doc.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (op === null || typeof op !== "object" || !("responses" in op)) continue;
      const operation = op as Record<string, unknown>;
      if (operation[PUBLIC_EXTENSION] === true) {
        operation.security = [];
        delete operation[PUBLIC_EXTENSION];
      } else {
        operation.security = [
          SAFE_METHODS.has(method) ? { [SECURITY.session]: [] } : { [SECURITY.session]: [], [SECURITY.csrf]: [] },
        ];
      }
    }
  }
  return doc;
}
