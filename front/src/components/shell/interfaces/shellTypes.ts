import type { GroupedService, ServiceGroup } from "@lib/interfaces/serviceGroupTypes";
import type { Service } from "@lib/services";

export type ServiceListProps = {
  services: Service[];
};

export type ServiceGroupBlockProps = {
  group: ServiceGroup;
  selected: string | null;
  onSelect: (name: string) => void;
};

export type ServiceRowProps = {
  item: GroupedService;
  selected: boolean;
  onSelect: (name: string) => void;
};

export type HostOptionProps = {
  host: string;
  checked: boolean;
  onToggle: (host: string) => void;
};
