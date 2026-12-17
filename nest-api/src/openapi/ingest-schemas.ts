import { JSON_BODY_LIMIT } from "@config/body-limit";
import { MAX_EVENTS_PER_REQUEST } from "@ingest/http-ingest.service";

import type { SchemaObject } from "./interfaces/openapiTypes";

/**
 * The hand-written half of the document (IKN-120): what the Swagger plugin cannot infer, because
 * the controllers take `unknown[]` or write the raw response.
 */

/**
 * One ECS event as `@elastic/ecs-pino-format` prints it. Only the fields Iknos reads are listed
 * (`src/ingest/parser.ts`); every other field is kept whole in `attrs` and searchable.
 */
export const ECS_EVENT_SCHEMA: SchemaObject = {
  type: "object",
  additionalProperties: true,
  description:
    "An ECS log line, exactly as the app would print it to stdout. Unknown fields are kept in `attrs`. " +
    "A malformed event is stored degraded or skipped, never fails the batch.",
  properties: {
    "@timestamp": { type: "string", format: "date-time" },
    "log.level": { type: "string", enum: ["trace", "debug", "info", "warn", "error", "fatal"] },
    message: { type: "string" },
    "ecs.version": { type: "string", example: "8.10.0" },
    "log.logger": { type: "string" },
    "trace.id": { type: "string" },
    "http.request.method": { type: "string" },
    "url.path": { type: "string" },
    "http.response.status_code": { type: "integer" },
    "event.duration": { type: "integer", description: "Nanoseconds, as ECS defines it." },
    "client.ip": { type: "string", description: "Overwritten with the poster's address as nginx saw it." },
    "user.id": { type: "string" },
    "host.hostname": { type: "string" },
    error: {
      type: "object",
      description: "Grouped into an issue by type, message and stack frames.",
      properties: { type: { type: "string" }, message: { type: "string" }, stack_trace: { type: "string" } },
    },
  },
};

const ECS_EXAMPLE = {
  "@timestamp": "2026-12-17T13:41:14.713Z",
  "log.level": "error",
  message: "Cannot read properties of undefined (reading 'id')",
  "ecs.version": "8.10.0",
  "url.path": "/checkout/",
  error: {
    type: "TypeError",
    message: "Cannot read properties of undefined (reading 'id')",
    stack_trace:
      "TypeError: Cannot read properties of undefined (reading 'id')\n    at Cart (https://pfa.1991computer.com/_next/static/chunks/app/page.js:1:2048)",
  },
};

export const INGEST_BODY_SCHEMA: SchemaObject = {
  type: "object",
  required: ["service", "events"],
  properties: {
    service: {
      type: "string",
      minLength: 1,
      maxLength: 64,
      description: "A row of the `service` registry, enabled. Unknown → 400.",
    },
    events: { type: "array", maxItems: MAX_EVENTS_PER_REQUEST, items: ECS_EVENT_SCHEMA },
  },
  example: { service: "pfa-front", events: [ECS_EXAMPLE] },
};

export const INGEST_RESULT_SCHEMA: SchemaObject = {
  type: "object",
  required: ["accepted", "rejected"],
  properties: {
    accepted: { type: "integer", example: 1 },
    rejected: { type: "integer", example: 0, description: "Events that were not objects." },
  },
};

export const INGEST_DESCRIPTION = [
  "The door for what no collector can tail: browser errors, and apps with no stdout on a host Iknos watches.",
  "",
  "- **Auth:** the `X-Iknos-Token` header. It travels in a JS bundle, so it names a sender; the guards are " +
    "the `service` registry, the origin allow-list (`IKNOS_INGEST_ORIGINS`, checked only when an `Origin` " +
    "is sent) and a rate limit per address (429).",
  `- **Limits:** ${MAX_EVENTS_PER_REQUEST} events per request, ${JSON_BODY_LIMIT} per body.`,
  "- **Transport:** with `IKNOS_INGEST_TRANSPORT=kafka` (production since 2026-12-17), 202 means the " +
    "broker acked the batch: durable, and queryable a moment later. A **503 with `Retry-After`** means the " +
    "broker is unavailable: keep the events and retry. With `direct`, 202 means committed to MySQL.",
  "- **Client:** copy `front/src/lib/report.ts` from the Iknos repo; it batches, dedupes and never throws.",
].join("\n");

export const OTLP_DESCRIPTION = [
  "OTLP/HTTP trace export, **JSON encoding only** (`application/json`, or `text/plain` as `sendBeacon` " +
    "sends it); protobuf answers 415. The body is an `ExportTraceServiceRequest`: see the " +
    "[OTLP specification](https://opentelemetry.io/docs/specs/otlp/#otlphttp).",
  "",
  "- **Auth:** a per-service write token (`pnpm token:create`), in `X-Iknos-Token` or `?token=` for a " +
    "beacon. The token decides the service; `service.name` in the payload is ignored.",
  "- **Limits:** a rate limit per address and per token (429 with `Retry-After`), and the token's own " +
    "origin list when an `Origin` is sent (403).",
].join("\n");

export const STREAM_DESCRIPTION = [
  "Live tail, `text/event-stream`. Same filters as `GET /api/logs`, applied to lines as they are stored.",
  "",
  "- `event: log`: `data` is one `LogRow` as JSON.",
  "- `event: lagged`: `data` is how many lines were skipped because this client read too slowly; draw a gap.",
  "- A comment `: connected` is sent first. On a server restart the stream ends and `EventSource` reconnects.",
].join("\n");

export const METRICS_DESCRIPTION =
  "Iknos's own Prometheus metrics (`text/plain; version=0.0.4`): ingest transport, Kafka writer and " +
  "grouper lag, dead letters, writer counters. **Loopback only**: the vhost sends `/metrics` to the " +
  "front, so it is read by Iknos's own scraper on the box, not over the internet.";
