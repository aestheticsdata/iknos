import { parseEnv } from "@config/env.validation";
import { IngestService } from "./ingest.service";
import { NginxSource } from "./nginx-source";
import { Pm2Source } from "./pm2-source";

import type { PrismaService } from "@db/prisma.service";
import type { RecordSink } from "./writer";

/**
 * This host's collector: PM2's files and the nginx files of the sites registered on this host,
 * stored under its `IKNOS_HOST_LABEL` (IKN-122). The same on the central host and on a collector;
 * only where committed lines go for the live tail differs.
 *
 * PM2 first, so on a tick where the database is unreachable the source that does not need it has
 * already run.
 */
export function buildIngestService(sink: RecordSink, prisma: PrismaService): IngestService {
  const env = parseEnv({ ...process.env });
  return new IngestService(
    {
      sources: [new Pm2Source(env.pm2LogGlob), new NginxSource(prisma, env.nginxSharedLog, env.hostLabel)],
      host: env.hostLabel,
    },
    sink,
    prisma,
  );
}
