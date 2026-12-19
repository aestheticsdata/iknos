import { SERVICE_KIND } from "@lib/interfaces/serviceGroupTypes";

import type { GroupedService, ServiceGroup, ServiceKind } from "@lib/interfaces/serviceGroupTypes";
import type { Service } from "@lib/services";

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
 * `-`. An app with two services or more is a group, each service labelled without the prefix. An
 * app with one is a group of one under its full name, which the sidebar draws as a plain row
 * beside the groups — no caret, and no catch-all group posing as an app (IKN-149). A→Z throughout.
 */
export const groupServices = (services: readonly Service[]): ServiceGroup[] => {
  const byApp = new Map<string, Service[]>();
  for (const service of services) {
    const app = appOf(service.name);
    byApp.set(app, [...(byApp.get(app) ?? []), service]);
  }

  return [...byApp.keys()].sort(byName).map((app) => {
    const members = byApp.get(app) ?? [];
    const alone = members.length === 1;
    return {
      key: app,
      title: alone ? members[0].name : titleOf(app),
      services: members
        .map((service) => ({
          service,
          // Alone, the full name; grouped, the name minus the prefix — and `itinera` beside
          // `itinera-front` keeps its name rather than an empty label.
          label: alone || service.name === app ? service.name : service.name.slice(app.length + 1),
          kind: serviceKind(service),
        }))
        .sort((a, b) => byName(a.label, b.label)),
    };
  });
};

/** The header's tally: probes answering, probes failing. Unprobed and stale services count in neither. */
export const healthTally = (services: readonly Service[]) => ({
  ok: services.filter((s) => s.health?.status === "ok").length,
  down: services.filter((s) => s.health?.status === "error").length,
});
