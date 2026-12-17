// The OpenAPI document as a file (IKN-120): `pnpm openapi:export` writes `openapi.json`. Not a CI gate.
import "reflect-metadata";

import { writeFileSync } from "node:fs";
import path from "node:path";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { buildOpenApiDocument } from "./openapi";

/**
 * Run from `dist/`, because the Swagger CLI plugin that reads the DTOs only runs under `nest build`.
 * `preview: true` builds the module graph without instantiating a provider: no MySQL, no Redis, no
 * broker is needed to describe the routes.
 */
async function main() {
  const app = await NestFactory.create(AppModule, { preview: true, logger: false });
  const out = path.resolve(process.cwd(), "openapi.json");
  writeFileSync(out, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
  await app.close();
  console.log(`wrote ${out}`);
}

void main();
