import type { ServiceGroup } from "@lib/interfaces/serviceGroupTypes";
import type { Service } from "@lib/services";

/**
 * The compact sidebar's service rules (IKN-143): what counts as failing, the pinned list, and which
 * groups open themselves.
 */

/** Down, as the `N DOWN` tally counts it: a probe that failed. Stale is amber, not down. */
export const isFailing = (service: Service): boolean => service.health?.status === "error";

/** Pin or unpin a service; the list keeps its order, a new pin goes last. */
export const togglePin = (pinned: readonly string[], name: string): string[] =>
  pinned.includes(name) ? pinned.filter((one) => one !== name) : [...pinned, name];

/** The pinned services that still exist, in pin order. */
export const pinnedOf = (services: readonly Service[], pinned: readonly string[]): Service[] =>
  pinned.map((name) => services.find((service) => service.name === name)).filter((s): s is Service => s !== undefined);

/** A group opens itself when one of its services is failing or is the one selected; else it stays folded. */
export const opensItself = (group: ServiceGroup, selected: string | null): boolean =>
  group.services.some((item) => isFailing(item.service) || item.service.name === selected);
