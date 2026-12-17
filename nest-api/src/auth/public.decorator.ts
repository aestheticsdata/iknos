import { applyDecorators, SetMetadata } from "@nestjs/common";
import { ApiExtension } from "@nestjs/swagger";

export const IS_PUBLIC = "iknos:public";

/** Read by `src/openapi/security.ts` (IKN-120): a public operation is documented with no auth. */
export const PUBLIC_EXTENSION = "x-iknos-public";

/**
 * Marks a route — or a whole controller — as reachable without a session.
 *
 * There are meant to be very few of these: `/health`, and the auth routes that by definition
 * run before a session exists. Every one of them is a hole in the default-deny property, so
 * adding one should feel like a decision rather than a convenience.
 *
 * It also marks the operation in the OpenAPI document, so the docs cannot claim a session where
 * the guard does not ask for one, or the reverse.
 */
export const Public = () => applyDecorators(SetMetadata(IS_PUBLIC, true), ApiExtension(PUBLIC_EXTENSION, true));
