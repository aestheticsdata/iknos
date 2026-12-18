import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";

import type { GroupedService, ServiceGroup, ServiceKind } from "@lib/interfaces/serviceGroupTypes";
import type { Service } from "@lib/services";

/** The key of the last group: services with no sibling to share an app with (`ANSWERS.md` §7). */
export const STANDALONE = "standalone";

/**
 * Names whose app is not their first dash-separated word. Empty today: every registry row follows
 * `<app>-<part>`. A row that does not (`1991chat-backend` filed under another app, say) goes here.
 */
export const GROUP_OVERRIDES: Readonly<Record<string, string>> = {};

/** The last word of a name, mapped to what it runs. A site with no suffix (`halcyon`) is a front. */
const KIND_BY_SUFFIX: Readonly<Record<string, ServiceKind>> = {
  front: SERVICE_KIND.front,
  web: SERVICE_KIND.front,
  api: SERVICE_KIND.api,
  server: SERVICE_KIND.api,
  backend: SERVICE_KIND.api,
  runner: SERVICE_KIND.worker,
  worker: SERVICE_KIND.worker,
  collector: SERVICE_KIND.worker,
};

/**
 * What a service is (IKN-128), from its name: the registry has no kind column and every row's
 * suffix says it. Without a known suffix, a site nginx serves is a front and anything else an API.
 */
export const serviceKind = (service: Service): ServiceKind => {
  const suffix = service.name.split("-").at(-1) ?? "";
  return KIND_BY_SUFFIX[suffix] ?? (service.site ? SERVICE_KIND.front : SERVICE_KIND.api);
};

const appOf = (name: string) => GROUP_OVERRIDES[name] ?? name.split("-")[0];

const titleOf = (app: string) => app.charAt(0).toUpperCase() + app.slice(1);

const byName = (a: string, b: string) => a.localeCompare(b);

/**
 * The sidebar's services, grouped by app (IKN-128, `ANSWERS.md` §7): the prefix before the first
 * `-`, once at least two services share it. A service with no sibling goes into the last group,
 * Standalone, under its full name. Groups and services are A→Z.
 */
export const groupServices = (services: readonly Service[], standaloneTitle: string): ServiceGroup[] => {
  const byApp = new Map<string, Service[]>();
  for (const service of services) {
    const app = appOf(service.name);
    byApp.set(app, [...(byApp.get(app) ?? []), service]);
  }

  const grouped: ServiceGroup[] = [];
  const alone: GroupedService[] = [];
  for (const app of [...byApp.keys()].sort(byName)) {
    const members = byApp.get(app) ?? [];
    if (members.length < 2) {
      alone.push(...members.map((service) => ({ service, label: service.name, kind: serviceKind(service) })));
      continue;
    }
    grouped.push({
      key: app,
      title: titleOf(app),
      services: members
        .map((service) => ({
          service,
          // `itinera` beside `itinera-front`: the bare row keeps its name rather than an empty label.
          label: service.name === app ? app : service.name.slice(app.length + 1),
          kind: serviceKind(service),
        }))
        .sort((a, b) => byName(a.label, b.label)),
    });
  }

  if (alone.length > 0) {
    grouped.push({
      key: STANDALONE,
      title: standaloneTitle,
      services: alone.sort((a, b) => byName(a.label, b.label)),
    });
  }
  return grouped;
};

/** The header's tally: probes answering, probes failing. Unprobed and stale services count in neither. */
export const healthTally = (services: readonly Service[]) => ({
  ok: services.filter((s) => s.health?.status === "ok").length,
  down: services.filter((s) => s.health?.status === "error").length,
});
