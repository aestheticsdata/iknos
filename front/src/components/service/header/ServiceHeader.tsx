import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";
import { formatUptime } from "@lib/serviceFormat";
import { serviceKind } from "@lib/serviceGroups";
import { cn } from "@lib/utils";
import { SERVICE_PAGE_TEXT } from "@text/servicePage";
import { Cog, Monitor, Server } from "lucide-react";

import type { ServiceHeaderProps } from "@components/service/interfaces/serviceViewTypes";
import type { ServiceKind } from "@lib/interfaces/serviceGroupTypes";

const KIND_ICON: Record<ServiceKind, typeof Monitor> = {
  [SERVICE_KIND.front]: Monitor,
  [SERVICE_KIND.api]: Server,
  [SERVICE_KIND.worker]: Cog,
};

const HEALTH_CHIP: Record<string, string> = {
  ok: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  error: "border-red-500/40 bg-red-500/10 text-red-300",
  stale: "border-amber-500/40 bg-amber-500/10 text-amber-300",
};

/**
 * The service page's head (IKN-142): type icon, name, the `/health` chip, the runtime line in mono
 * (release · node · pm2 id · uptime) and the restarts chip — amber once the process has restarted.
 */
export const ServiceHeader = ({ service, runtime }: ServiceHeaderProps) => {
  const Icon = KIND_ICON[serviceKind(service)];
  const probe = runtime?.probe ?? null;
  const proc = runtime?.process ?? null;
  const facts = [
    runtime?.release ? SERVICE_PAGE_TEXT.release(runtime.release) : null,
    proc?.nodeVersion ? SERVICE_PAGE_TEXT.node(proc.nodeVersion) : null,
    proc?.pm2Id != null ? SERVICE_PAGE_TEXT.pm2Id(proc.pm2Id) : null,
    proc?.startedAt ? SERVICE_PAGE_TEXT.up(formatUptime(proc.startedAt)) : null,
  ].filter((fact): fact is string => fact !== null);

  return (
    <header
      className="flex flex-col gap-2"
      data-testid="service-header"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <Icon
          className="size-5 text-slate-400"
          aria-hidden="true"
        />
        <h1 className="font-display text-2xl font-semibold text-slate-50">{service.name}</h1>
        <span
          className={cn(
            "rounded-md border px-1.5 py-0.5 font-mono text-micro transition-colors duration-200",
            probe === null ? "border-ink-800 bg-ink-850 text-slate-400" : HEALTH_CHIP[probe.status],
          )}
          data-testid="service-health"
        >
          {probe === null
            ? SERVICE_PAGE_TEXT.unprobed
            : `${SERVICE_PAGE_TEXT.health[probe.status] ?? probe.status} · ${SERVICE_PAGE_TEXT.healthDetail(probe.httpStatus)}`}
        </span>
        {proc !== null && (
          <span
            className={cn(
              "rounded-md border px-1.5 py-0.5 font-mono text-micro",
              proc.restarts > 0
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-ink-800 bg-ink-850 text-slate-400",
            )}
            data-testid="service-restarts"
          >
            {SERVICE_PAGE_TEXT.restarts(proc.restarts)}
          </span>
        )}
      </div>
      {facts.length > 0 && <p className="font-mono text-xs text-slate-400">{facts.join(" · ")}</p>}
    </header>
  );
};
