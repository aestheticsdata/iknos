#!/usr/bin/env node
// `pnpm issues:rebuild` (IKN-118): regroup every error still in the Kafka topic (72 h) under the
// current fingerprint rules. Empties `issue`, `issue_event` and `grouped_event` — triage included —
// and replays `iknos.logs.v1` into them. Run it on the box the API runs on: the route answers on
// loopback only. The port is IKNOS_PORT, else the one in .env, else 6900 (production's).
//
//   cd /var/www/iknos/nest-api && pnpm issues:rebuild
import { readFileSync } from "node:fs";

const fromEnvFile = () => {
  try {
    return readFileSync(new URL("../.env", import.meta.url), "utf8").match(/^IKNOS_PORT=["']?(\d+)/m)?.[1];
  } catch {
    return undefined;
  }
};
const port = process.env.IKNOS_PORT ?? fromEnvFile() ?? "6900";

const res = await fetch(`http://127.0.0.1:${port}/internal/issues/rebuild`, { method: "POST" });
const body = await res.text();
if (!res.ok) {
  console.error(`rebuild refused (HTTP ${res.status}): ${body}`);
  process.exit(1);
}
const { issues, events } = JSON.parse(body);
console.log(
  `emptied ${issues} issues and ${events} occurrence rows; iknos-grouper is replaying the topic from its first kept record.`,
);
