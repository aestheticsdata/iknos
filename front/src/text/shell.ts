/** The theme D shell's copy (IKN-128): sidebar, top bar, banners. */
export const SHELL_TEXT = {
  brand: "IKNOS",
  navLabel: "Navigation",
  viewsLabel: "Views",
  collapse: "Collapse sidebar, ⌘B",
  openMenu: "Open navigation",

  /* Host selector — `ANSWERS.md` §6. */
  hostsLabel: "Hosts in view",
  allHosts: "All hosts",
  hostsPending: "hosts…",
  moreHosts: (n: number) => `+ ${n === 1 ? "1 host" : `${n} hosts`}`,
  andHost: (name: string) => `+ ${name}`,
  hostCpu: "cpu",
  hostMem: "mem",
  hostDisk: "disk",
  hostUnread: "no reading",

  /* Services — `ANSWERS.md` §7. */
  services: "Services",
  servicesCount: (n: number) => `Services · ${n}`,
  okCount: (n: number) => `${n} OK`,
  downCount: (n: number) => `${n} DOWN`,
  filterPlaceholder: "Filter services…",
  filterLabel: "Filter services",
  /* Compact sidebar (IKN-143). */
  filterCount: (n: number) => `${n} services`,
  failingToggle: (n: number) => `${n} ↓`,
  failingOnly: (n: number) => `Show only the ${n} failing services`,
  failingAll: "Show every service",
  pinned: "Pinned",
  allTally: "All",
  pin: (name: string) => `Pin ${name}`,
  unpin: (name: string) => `Unpin ${name}`,
  pinHint: "Right-click a service to pin it",
  footerIngest: (events: string, lag: string) => `${events} ev/h · lag ${lag}`,
  footerIngestOpen: "Open the ingest pipeline",
  footerAvatar: "You",
  filterKey: "S",
  standalone: "Standalone",
  allServices: "All services",
  noMatch: "No service matches.",
  noServices: "No services — the API is unreachable or the registry is empty.",
  paused: "paused",
  healthWord: { ok: "healthy", error: "failing", stale: "stale" } as Record<string, string>,
  openService: (name: string) => `Open ${name}`,
  toggleGroup: (title: string) => `Show or hide ${title}`,

  /* Ingest — the rail card of IKN-24, restyled. */
  ingest: "Ingest · 60m",
  kafkaLag: (n: string) => `kafka lag ${n}`,
  ingestEvents: (n: string) => `${n} ev`,
  ingestNothingYet: "No reading yet.",
  ingestOpen: "Storage",

  signOut: "Sign out",
  signingOut: "Signing out",

  /* Top bar. */
  breadcrumbLabel: "Breadcrumb",
  searchPlaceholder: "Search logs, traces, issues…",
  periodLabel: "Period",
  live: "LIVE",
  liveOn: "Live tail on",
  liveOff: "Live tail paused",

  /* Banners — `15-states-empty-loading-error.png`. */
  lagBanner: (lag: string) => `Collector is behind — the newest data is ${lag} old.`,
  lagBannerUnknown: "Collector is behind — new lines are not being written.",
  downBanner: "Ingestion is stopped — the collector has not answered for over a minute.",
  retry: "Retry",
} as const;
