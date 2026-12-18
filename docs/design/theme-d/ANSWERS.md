# Answers to the pre-implementation questions

Decisions confirmed by Sébastien: light theme dropped, alert rules read-only, status bar and onboarding tour kept (restyled).

## Features not shown in the mockups
1. **Light theme**: drop it and its toggle. Dark only. Keep the CSS-variable structure.
2. **UTC / local clock**: small segmented control `UTC | CET` right after the clock in the top bar. Persist in localStorage.
3. **Host gauges and storage**: a page of their own, **Hosts** (sidebar view, lucide `Server`, already in the sidebar mock). One card per host with CPU / memory / load sparklines and disk bars, using the same card and chart patterns. The node-selector dropdown shows a compact summary per host (CPU %, mem %, disk %) and links to that page.
4. **Keep both, restyled to theme D**:
   - bottom status bar: desktop ≥1024 px only, 28 px high, mono 10.5 px, `bg-ink-950`, top border `ink-800`, mode chip `bg-cyan-950 text-cyan-400`;
   - onboarding tour: shadcn Popover with cyan step dots.
5. **Log detail panel, in this order**:
   - header;
   - message;
   - meta grid (route, duration, IP, trace);
   - **IP · whois**: a collapsible section opened by clicking the IP card (org, ASN, country, reverse DNS, in mono), drawn in `16-mobile-event-detail.png`;
   - **Trace**: mini waterfall of the first 6 spans plus an "Open trace waterfall" button;
   - "Same message · 24 h";
   - JSON.

## Shell
6. **Node selector**: multi-select. The default is a merged view of all hosts. Merged lists show a host chip (mono, `ink-850`). Selecting one host filters to it.
7. **Grouping by app**: group on the name prefix before the first `-` when at least 2 services share it. Services without a sibling (halcyon, wanderer, fighter, landing-page…) go into a last group, **Standalone**, sorted A→Z. Allow an optional override map in config.
8. **Click on a service** → per-service page (`07-service-page.png`). Tabs: Overview (default), Logs, Routes, Issues, Alerts.
9. **Period**: the top-bar period drives every screen, Traffic included (7 d is just its default).
   - LIVE outside Logs: the window keeps sliding to "now" and data refreshes every 15 s.
   - LIVE off: the window is frozen.
   - On Logs, LIVE = tail.

## Logs
10. **"Same message · 24 h"**: same fingerprint as Issues (message normalised, numbers and ids stripped), within the same service. If the log belongs to an issue, link to that issue.
11. **"Surrounding logs"**: all services ±30 s by default, with a toggle "same service ±50 lines".
    **"Jump to time"**: a popover date-time picker. It scrolls the list to that timestamp and recentres the window.

## AI runs / Trace
12. **Scatter dot colour** = check result (status colours: passed emerald, failed red, no checks slate). The service shows in the tooltip. The amber outlier in the earlier mock is fixed: it now uses its status colour plus an annotation.
13. **Missing field**: show `—` in `slate-500`. If a whole group is missing (e.g. no prefill/decode data), hide that block. Never invent a value.
14. **Compare**: both modes, drawn in `08-compare-runs.png`.
    - Default: two attempts inside one trace, opened from the span panel.
    - Also: two traces picked in the runs table (checkboxes + "Compare").
    - For runs traced with metadata only, the Outputs card explains that no output diff is possible.

## Issues
15. **"Most widespread"**: same fingerprint (error type + normalised message) across services; the value is the number of services. This needs a cross-service grouping on the existing fingerprints. If that is costly, replace the card with "Most frequent issue".

## Alerts
16. **Rules with no single value**:
    - health down and similar: draw a 24 h state strip (firing segments red/amber, ok `slate-800`) instead of a line;
    - `absent()` rules: bars of log lines per hour, with the absent window shaded.
17. **Rules are read-only**: drop "+ New rule". The Rules tab lists every rule with its expression (mono), severity, services, last fired and state.
18. **Silence**: a dropdown with 15 min / 1 h / 4 h / 24 h / until resolved.

## Screens still to draw (19–20)
All drawn. See `screens/` and README §5:
- Metrics (route table + route detail);
- per-service page;
- per-site Traffic;
- AI quality;
- AI versions (prompt × model grid);
- AI test sets;
- login;
- empty / loading / error states;
- two 390 px phone screens (logs as cards, full-screen detail).

Register is the login card with a name field and the note "an admin approves new accounts".

## Added after review
- **Compact sidebar**: see README §4. Target: at least 15 services visible without scrolling at 800 px height.
- **Kafka monitoring**: new page **Ingest** (sidebar view under Hosts, `18-ingest-kafka.png`). The sidebar footer and the ingest status shown in the top bar link to it. Add a default alert rule on consumer lag (e.g. ≥ 1 500 for 5 min) and on DLQ growth.
