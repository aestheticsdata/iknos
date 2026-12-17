import { SESSION_COOKIE_NAME } from "@auth/session.constants";
import { CSRF_HEADER } from "@auth/session.guard";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { applySecurity, SECURITY } from "./security";

import type { INestApplication } from "@nestjs/common";

/**
 * No global prefix: every API route carries `api/` itself, and nginx sends `/api/` to this process.
 * `base` is only the mount point Nest needs: with the UI off (IKN-123), nothing is served there.
 */
export const OPENAPI_PATH = { base: "api/docs", json: "api/docs-json" } as const;

/**
 * The OpenAPI document (IKN-120), generated from the controllers by the Swagger CLI plugin
 * (`nest-cli.json`), with the hand-written schemas of `ingest-schemas.ts` and `examples.ts`.
 */
export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Iknos API")
    .setDescription(
      "Logs, metrics, traces and alerts for the 1991computer fleet. Two routes are meant for other apps: " +
        "`POST /api/ingest` (ECS logs) and `POST /api/otlp/v1/traces` (OTLP/HTTP JSON). Every other route " +
        "is the Iknos front's, behind the session cookie.",
    )
    .setVersion("1")
    .addCookieAuth(SESSION_COOKIE_NAME, { type: "apiKey", in: "cookie", name: SESSION_COOKIE_NAME }, SECURITY.session)
    .addApiKey(
      {
        type: "apiKey",
        in: "header",
        name: CSRF_HEADER,
        description: "Unsafe verbs: echo the `csrfToken` that `POST /api/auth/login` and `GET /api/csrf` return.",
      },
      SECURITY.csrf,
    )
    .build();
  return applySecurity(SwaggerModule.createDocument(app, config));
}

/**
 * The JSON at `/api/docs-json`, served by Express outside the session guard. No Swagger UI (IKN-123):
 * Itinera (itinera.1991computer.com) reads this document and is the reference and console for it.
 */
export function mountOpenApi(app: INestApplication): void {
  SwaggerModule.setup(OPENAPI_PATH.base, app, () => buildOpenApiDocument(app), {
    ui: false,
    raw: ["json"],
    jsonDocumentUrl: OPENAPI_PATH.json,
  });
}
