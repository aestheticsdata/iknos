import type { Service } from "@lib/services";

/** What a service is, for the sidebar's type icon (IKN-128): `Monitor`, `Server`, `Cog`. */
export const SERVICE_KIND = { front: "front", api: "api", worker: "worker" } as const;
export type ServiceKind = (typeof SERVICE_KIND)[keyof typeof SERVICE_KIND];

/** One service under its app, with the label the sidebar prints (the name minus the app prefix). */
export type GroupedService = {
  service: Service;
  label: string;
  kind: ServiceKind;
};

/** An app and its services. `key` is the app prefix, or `STANDALONE` for the last group. */
export type ServiceGroup = {
  key: string;
  title: string;
  services: GroupedService[];
};
