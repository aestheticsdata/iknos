/**
 * The Logs view's copy, in one place — the same split the chassis and the auth screens use.
 *
 * English, like the rest of the interface and unlike the tickets.
 */
/**
 * The time label, shared by the column heading and the detail pane so the hydration invariant the
 * spec guards — a bare `time` until the zone is known — cannot be true in one of them and not the
 * other. Everything else in the two vocabularies differs on purpose; this one may not.
 */
const timeLabel = (zone: string | null) => (zone === null ? "time" : `time · ${zone.toLowerCase()}`);

export const LOGS_TEXT = {
  /* Token query bar */
  filtersLabel: "Filters",
  addFilter: "add filter",
  filterOn: "Disable this filter, keeping its value",
  filterOff: "Re-enable this filter",
  removeFilter: "Remove this filter",
  live: "LIVE",
  paused: "PAUSED",
  liveHint: "Follow new lines as they arrive",
  pausedHint: "Scrolled away from the top — new lines are held",
  resume: "back to top",
  newLines: (n: number) => `${n} new ${n === 1 ? "line" : "lines"}`,
  fullscreen: "fullscreen",
  filterNames: {
    service: "service",
    level: "level",
    route: "route",
    status: "status",
    q: "text",
    ip: "ip",
    traceId: "trace",
  },

  /* Window */
  // Source-neutral: a bucket click and a manual jump both land here, and the badge cannot tell
  // which one put it there.
  pinnedWindow: "pinned window",
  unpinWindow: "back to the range",
  refresh: "refresh",
  jumpToTime: "jump to time",
  go: "go",

  /* Histogram */
  histogramLabel: "Volume over the selected range",
  anomaly: (count: number) => `+${count} err`,
  anomalyHint: "The interval whose error count is furthest above the rest of the window",
  bucketHint: "Narrow the range to this interval",
  /*
   * The bubble's rows — the bar taken apart, then what its height is worth.
   *
   * Lowercase and unpunctuated like every other `TooltipBlock` label: they are read down a column
   * rather than one at a time. `lines` and not `total`, because the number it names is the same
   * thing the panel underneath is counting, and the two should agree in words as well as in value.
   */
  bucketRows: {
    error: "error",
    warn: "warn",
    info: "info",
    lines: "lines",
    /* The marker's extra row, and the only one that is a comparison rather than a count. */
    excess: "above usual",
  },
  noVolume: "No lines in this range.",

  /* Table */
  columns: {
    /*
     * Labelled with the zone in force, because the column shows a time of day and nothing else —
     * the reader has no other way to tell a UTC panel from a local one, and guessing wrong is how
     * an incident gets described two hours off.
     *
     * Bare `time` before the zone is known: this header is one of the few things in the panel that
     * *does* render on the server, where the answer is unknowable, and a label that guesses `utc`
     * for one frame would be wrong for most readers on every single page load.
     */
    time: timeLabel,
    level: "lvl",
    service: "service",
    ip: "ip",
    route: "route",
    status: "st",
    message: "message",
    trace: "trace",
    duration: "dur",
  },

  /*
   * The detail pane's labels — the columns above, spelled out.
   *
   * One vocabulary until IKN-60, and the split is the point rather than a duplication to tidy away
   * later. `lvl`, `st` and `dur` are what a heading has to be when eight columns share the width of
   * a log line; a modal has no such constraint, and carrying the abbreviations into it was
   * inheriting a compromise instead of making one. The pane can afford the words, so it says them.
   *
   * The last four never had a column above them to borrow from. `client` and not `ip`: it is the
   * address of whoever called, and the pane already says `host` for the machine that answered — two
   * words that would be one letter apart as `ip` and `host`.
   */
  detailFields: {
    time: timeLabel,
    level: "level",
    service: "service",
    route: "route",
    status: "status",
    trace: "trace",
    duration: "duration",
    client: "client",
    user: "user",
    host: "host",
    agent: "agent",
  },
  empty: "No lines match these filters in this range.",
  /* Stem only; `<LoadingNote>` draws the spinner — see `SERVICE_TEXT.loading` (IKN-57). */
  loading: "loading",
  /* The scroll edges' overlay (IKN-59) — which way the page being fetched is walking. Stems too. */
  loadingNewer: "loading newer lines",
  loadingOlder: "loading older lines",
  endOfResults: "That is every line in the range.",
  openRow: "Show the raw event",
  /*
   * The raw event is the wire payload and its `ts` is UTC whatever the column beside it reads, so
   * the heading says so — but only when the two actually differ. A panel already in UTC would gain
   * nothing from `event · utc` except a second place to read the same word.
   */
  rawEvent: (zone: string | null) => (zone === null || zone.toLowerCase() === "utc" ? "event" : "event · utc"),
  context: "context",
  stack: "stack",
  openTrace: "trace",
  /* The footer's `⌘I` slot, filled by IKN-14 — the shortcut itself cannot fire inside a modal. */
  openIssue: "issue",
  copyRow: "copy NDJSON",
  copied: "copied",
  /* The tooltip on the client address's copy control, and the name a screen reader gets for it —
     the glyph alone says "copy" and not "copy what", which is the half that matters when the pane
     has four values in it a reader might have meant. */
  copy: "copy",
  copyIp: "copy the client address",
  /*
   * The IP column's heading tooltip (IKN-72). Its cells are blank on most lines, and blank is the
   * right ink for "not applicable" — but a column that is mostly empty needs one sentence saying
   * that this is its normal state rather than a column that failed to load.
   */
  ipColumnHint: "The caller's address — only lines that report one, nginx's above all",

  /* Grouping by address (IKN-72) */
  ipGroups: "by ip",
  ipGroupsHint: "Hits per client address over the range, under the same filters",
  ipGroupsLabel: "Hits per client address",
  ipGroupsColumns: { ip: "ip", hits: "hits", routes: "routes", lastSeen: "last" },
  /* Said when the cap cut the list, so the bottom row is not read as the quietest address there is. */
  ipGroupsTruncated: (n: number) => `busiest ${n} — quieter addresses not shown`,
  ipGroupsEmpty: "No line in this range carries a client address.",
  filterIp: "show only this address",

  /*
   * Whois on demand (IKN-73). The control is a word and not a glyph: it is the one action in the
   * row that leaves the box, and a reader should know what pressing it asks before pressing it.
   */
  whois: "whois",
  whoisHint: "Look up who this address belongs to and where it is",
  whoisLabel: (ip: string) => `whois for ${ip}`,
  /* Stem only; `<LoadingNote>` draws the spinner. */
  whoisLoading: "looking up",
  /* Tooltip on the answer — the second click on an address is the cache's, and that is worth knowing. */
  whoisCached: "cached answer — no external call was made",
  whoisFresh: "asked the provider just now",
  /* Every `unknown` says why, never a blank — the ticket's rule for a provider that let us down. */
  whoisUnknown: {
    private: "unknown — a private or loopback address, nobody registers it",
    refused: "unknown — the provider has nothing on this address",
    unavailable: "unknown — the provider did not answer, try again later",
  },

  /* Trace */
  traceTitle: "trace",
  traceTotal: (duration: string) => `${duration} total`,
  /* The `dur` cell's bubble: the wire's integer, for whoever needs more than the rounded form (IKN-40). */
  exactMs: (ms: number) => `${ms} ms`,
  traceTruncated: "This trace logged more lines than are shown — the total covers only these.",
  /*
   * The lane's rows. `offset` is where the line sits in the trace, `took` is what it measured —
   * and `not measured` is a value rather than a dash, because half the lines in a trace are a
   * `console.log` in the middle of a handler: they have a timestamp and no duration, and the lane
   * draws them as a tick. A dash there would read as a duration that came back empty.
   */
  traceRows: { offset: "offset", took: "took", unmeasured: "not measured" },
  traceEmpty: "No lines carry this trace id in the current range.",
  copyTraceId: "copy id",
  openInLogs: "open in logs",
  close: "close",

  /* Live tail */
  gap: (n: number) => `${n} ${n === 1 ? "line" : "lines"} dropped — the tail could not keep up`,
  /* Stem only, like the rest — though nothing renders this yet: `useLiveTail` computes `connected`
     and no caller reads it, so a dropped stream is invisible today. Wiring it is its own ticket with
     its own question in it (is a reconnect an attempt or a fault), and stripping the ellipsis here
     now is what keeps the rule from having an exception waiting inside it. */
  disconnected: "connection lost — reconnecting",
  reconnected: "reconnected",

  /* Failures */
  searchFailed: "Could not load logs.",
  histogramFailed: "Could not load the volume chart.",
  ipGroupsFailed: "Could not load the addresses.",
  whoisFailed: "unknown — the lookup did not reach the API",
  traceFailed: "Could not load this trace.",
  /* Said inside the pane and not over the stream: the line is still on screen and still readable,
     and only the half that had to be fetched is missing. */
  detailFailed: "Could not load the rest of this line.",
  retry: "retry",

  /* Theme D (IKN-129): the screen header, the detail panel, the mobile list. */
  title: "Logs",
  levelCount: (level: string, n: string) => `${level} ${n}`,
  groupByIp: "Group by IP",
  jumpHeader: "Jump to time",
  jumpGo: "Go",
  jumpLabel: "Date and time to jump to",
  closePanel: "Close",
  backToList: "Back to logs",
  panelMeta: {
    route: "route",
    duration: "duration",
    ip: "ip",
    trace: "trace",
    status: "status",
    host: "host",
  },
  whoisSection: "IP · whois",
  whoisLookup: "Look up",
  whoisOrg: "org",
  whoisAsn: "asn",
  whoisCountry: "country",
  whoisDomain: "domain",
  traceSection: "Trace",
  traceSpans: (shown: number, total: number) => (shown < total ? `first ${shown} of ${total}` : `${total} lines`),
  openTraceWaterfall: "Open trace waterfall",
  similarSection: "Same message · 24 h",
  similarTotal: (n: string) => `${n}×`,
  similarFailed: "Could not count this message over the last day.",
  similarIssue: "Open the issue",
  jsonSection: "Event · ECS",
  surrounding: "Surrounding logs",
  surroundingSameService: "Same service ± 50 lines",
  surroundingAll: "All services ± 30 s",
  openIssueAction: "Open issue",
  copyError: "Copy error",
  noTrace: "No trace on this line.",
} as const;
