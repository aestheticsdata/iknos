import type { SHELL_VIEWS } from "@components/shell/sidebar/shellViews";
import type { GroupedService, ServiceGroup } from "@lib/interfaces/serviceGroupTypes";
import type { Service } from "@lib/services";

export type ServiceListProps = {
  services: Service[];
};

export type ServiceGroupBlockProps = {
  group: ServiceGroup;
  selected: string | null;
  onSelect: (name: string) => void;
  /** Open on mount: a failure in it, the selected service, or a filter in force (IKN-143). */
  open: boolean;
  pinned: readonly string[];
};

export type ServiceRowProps = {
  item: GroupedService;
  selected: boolean;
  onSelect: (name: string) => void;
  pinned: boolean;
};

export type HostOptionProps = {
  host: string;
  checked: boolean;
  onToggle: (host: string) => void;
};

/** One sidebar view as `shellViews.ts` declares it. */
export type ShellView = (typeof SHELL_VIEWS)[number];

export type ViewRowProps = {
  view: ShellView;
  label: string;
  active: boolean;
  count: number | null;
  /** The current query, carried to the view (range, hosts…). */
  search: string;
  /** An AI group row, indented under the group. */
  nested?: boolean;
};

export type PinnedServicesProps = {
  services: Service[];
  selected: string | null;
  onSelect: (name: string) => void;
};
