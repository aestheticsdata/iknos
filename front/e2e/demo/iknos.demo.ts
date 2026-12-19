import { expect, test } from "@e2e/demo/fixture";

import type { Locator, Page } from "@playwright/test";

/**
 * Iknos, end to end — one continuous take over the theme D console (IKN-127 → IKN-149), seven
 * chapters: the logs, one service, issues, alerts, the Kafka ingest and its host, traffic, and the
 * AI runs (LAN-176).
 *
 * This file is the storyboard and nothing else: no pointer paths, no video, no timing arithmetic.
 * Those live in `cursor.ts`, `fixture.ts` and `pacing.ts`, so what is left here reads as a shot
 * list and can be reordered by moving blocks around.
 *
 * Four rules it never breaks.
 *
 * NOTHING IS TOUCHED. The take is read-only — no resolve, ignore, reopen, acknowledge, silence,
 * nothing copied to the clipboard, nobody signed out — which is why there is no `arrange.ts`
 * beside this file. The dangerous keys are global: ⌘⇧L signs out, ⌘C copies the selected row.
 * Nothing is typed outside the query drawer and the palette.
 *
 * NOTHING IS ASSERTED THAT MOVES. Every timestamp, every `N ago`, the recency dots, the collector
 * pill, the sidebar sparklines, the health pills, the KPI figures and the status bar are live — the
 * fake fleet writes under the camera, and the alert engine opens alerts of its own. Waits are on a
 * message, a trace, a fingerprint, a test id.
 *
 * NO URL IS EVER TYPED, except the first. Everything after `/logs/` is reached by clicking — the
 * sidebar, the palette, a row, a card.
 *
 * MODALS ARE ADDRESSED OPEN. The dialogs are shadcn's (Radix), and a closing one is still in the DOM
 * while it animates out. So a modal is only ever addressed open, under its own name (`modal()`
 * below), and Escape — innermost first — is how each one closes.
 *
 * The one real cost, stated: Iknos has a single account and a single live session. The setup
 * project's sign-in revoked yours. That is in the README.
 */

/** The through-line: the corpus's incident service, and its 50-count `FetchError` issue. */
const SERVICE = "beacon-api";

/** Its recurring error — what the search finds, and the line the detail and trace open from. */
const ERROR_WORD = "FetchError";
const ERROR_LINE = "FetchError: forecast upstream request timed out";

/**
 * Its grouped issue. ⚠️ A fingerprint is computed from the error template by the production
 * `fingerprintOf`, so it changes whenever the corpus's stack paths do — this one is from the
 * corpus as re-authored for IKN-67 (`pnpm mock:author` prints the digest).
 */
const ISSUE = "6ca3eb803cff06f6";

/** The busiest mock site — the launch spike five days back (`nest-api/mock/traffic.ts`). */
const SITE = "fathom-front";

/** The first traced FetchError line — the fleet writes the same message live, untraced. */
const tracedError = (on: Page) =>
  on
    .locator('[data-testid="log-row"]', { hasText: ERROR_LINE })
    .filter({ has: on.getByTestId("log-trace") })
    .first();

test("iknos, end to end", async ({ demo }) => {
  const page = demo.page;

  const modal = (name: string) =>
    page.locator(`[data-testid="${name}"]:is(dialog[open], [role="dialog"][data-state="open"])`);
  const view = (key: string) => page.locator(`[data-testid="rail-view-link"][data-view="${key}"]`);

  /**
   * Marks an element once it has finished animating in. A box read on the frame it became visible
   * is the box of its first animation frame — smaller than the element, so the film's spotlight
   * would ring part of it.
   */
  const markSettled = async (target: Locator) => {
    await target.evaluate((node) =>
      Promise.all(node.getAnimations({ subtree: true }).map((animation) => animation.finished)),
    );
    await demo.mark(target);
  };

  /** Walk the pointer along a family of marks, pausing on each. */
  const sweep = async (marks: Locator, positions: number[], hold: number) => {
    const count = await marks.count();
    for (const index of positions.filter((i) => i < count)) {
      await demo.moveTo(marks.nth(index), { dwell: hold });
    }
  };

  // ── 1 ── Logs ────────────────────────────────────────────────────────────
  await demo.open("/logs/");
  await demo.chapter("Logs");
  await expect(page.getByTestId("log-row").first()).toBeVisible();
  demo.shot("logs");
  await demo.dwell(1800);
  await demo.mark(page.getByTestId("log-panel"));
  await demo.mark(page.getByTestId("stream-scroll"));

  // The range: a day, then the week again — the histogram redrawn on each.
  await demo.click(page.locator('[data-testid="range-button"][data-range="24h"]'));
  await demo.dwell(1500);
  await demo.click(page.locator('[data-testid="range-button"][data-range="7d"]'));
  await demo.dwell(1100);

  // Search: `/` opens the drawer on its free text, a word typed, applied — the stream and the
  // histogram narrow to it.
  await demo.press("/");
  const drawer = page.getByTestId("filter-drawer");
  await expect(drawer).toBeVisible();
  await demo.mark(page.getByTestId("query-bar"));
  await demo.fill(drawer.getByTestId("filter-drawer-value"), ERROR_WORD);
  await demo.dwell(400);
  await demo.click(drawer.getByTestId("filter-drawer-submit"));
  const searched = page.locator('[data-testid="filter-chip"][data-filter="q"]');
  await expect(searched).toBeVisible();
  const errorRow = tracedError(page);
  await expect(errorRow).toBeVisible();
  await demo.dwell(1800);

  // The traced line opens its detail beside the stream.
  await demo.click(errorRow, { aim: "text" });
  const detail = page.getByTestId("detail-panel");
  await expect(detail).toBeVisible();
  await markSettled(detail);
  demo.shot("errors", async (still) => {
    await tracedError(still).click();
    await expect(still.getByTestId("detail-panel")).toBeVisible();
  });
  await demo.dwell(2200);

  // Its trace: the request followed across services, from the detail's own trace link.
  await demo.click(detail.getByTestId("row-detail-trace"));
  const trace = modal("trace-timeline");
  await expect(trace).toBeVisible();
  await markSettled(trace);
  await demo.dwell(1400);
  await sweep(trace.getByTestId("trace-lane"), [0, 1, 2, 3, 4], 480);
  await demo.dwell(1000);
  // ⚠️ Escape does not reach this dialog while the detail panel holds the focus: its own close.
  await demo.click(trace.getByTestId("trace-close"));
  await expect(trace).toHaveCount(0);
  await demo.dwell(600);
  await demo.click(detail.getByTestId("row-detail-close"));
  await demo.dwell(500);
  await demo.click(searched.getByTestId("filter-remove"));
  await expect(searched).toHaveCount(0);
  await demo.dwell(700);

  // ── 2 ── One service ─────────────────────────────────────────────────────
  // The sidebar: the product's group unfolded, its API opened on its own page.
  const railRow = page.locator(`[data-testid="rail-service"][data-service="${SERVICE}"]`);
  if (!(await railRow.isVisible())) {
    await demo.click(
      page
        .getByTestId("rail-group")
        .filter({ hasText: /beacon/i })
        .first(),
    );
    await expect(railRow).toBeVisible();
    await demo.dwell(500);
  }
  await demo.click(railRow, { aim: "text" });
  await expect(page.getByTestId("service-header")).toBeVisible();
  await demo.chapter("One service");
  demo.shot("service");
  await demo.dwell(1600);
  await demo.mark(page.getByTestId("service-header"));
  await demo.mark(page.getByTestId("kpi-card").first().locator("xpath=.."));
  await sweep(page.getByTestId("kpi-card"), [0, 1, 2, 3, 4], 520);
  await demo.dwell(800);

  // The Routes tab: every route of the service, its volume, p95 and errors.
  await demo.click(page.locator('[data-testid="service-tab"][data-tab="routes"]'));
  await demo.dwell(1800);
  await demo.click(page.locator('[data-testid="service-tab"][data-tab="overview"]'));
  await demo.dwell(1000);

  // ── 3 ── Issues ──────────────────────────────────────────────────────────
  await demo.click(view("issues"));
  await expect(page.getByTestId("issue-open").first()).toBeVisible();
  await demo.chapter("Issues");
  await demo.mark(page.getByTestId("issues-view"));
  await demo.dwell(1500);
  // The scope the service page left is let go: every app's issues.
  await demo.click(page.getByTestId("rail-all"));
  await expect(page.getByTestId("rail-all")).toHaveCount(0);
  demo.shot("issues");
  await demo.dwell(1400);

  // ⚠️ The panel's footer is `resolve` / `ignore` / `reopen`. The panel is read, and closed.
  await demo.click(page.locator(`[data-testid="issue-open"][data-fingerprint="${ISSUE}"]`), { aim: "text" });
  const issue = page.getByTestId("issue-panel");
  await expect(issue).toBeVisible();
  await markSettled(issue);
  await demo.dwell(2400);
  // ⚠️ Escape does not close this panel, and its `?issue=` would ride the sidebar link to Alerts.
  await demo.click(issue.getByTestId("issue-close"));
  await expect(issue).toHaveCount(0);
  await demo.dwell(700);

  // ── 4 ── Alerts ──────────────────────────────────────────────────────────
  // /alerts opens on `firing`, which the corpus leaves nearly empty. The story is in `resolved`.
  await demo.click(view("alerts"));
  await expect(page.getByTestId("alerts-view")).toBeVisible();
  await demo.chapter("Alerts");
  await demo.mark(page.getByTestId("alerts-timeline"));
  await demo.dwell(1600);
  await demo.click(page.locator('[data-testid="alerts-state"][data-state="resolved"]'));
  const card = page.locator('[data-testid="alert-card"]', { hasText: SERVICE }).first();
  await expect(card).toBeVisible();
  demo.shot("alerts");
  await demo.dwell(1400);
  // The card's title opens it, not the card.
  await demo.click(card.getByTestId("alert-open"), { aim: "text" });
  const alert = modal("alert-modal");
  await expect(alert).toBeVisible();
  await markSettled(alert);
  await demo.dwell(2400);
  await demo.press("Escape");
  await expect(alert).toHaveCount(0);
  await demo.dwell(700);

  // ── 5 ── Ingest: the Kafka pipeline, and the machine under it ────────────
  // ⌘K, a view's name typed, and the palette goes there.
  // ⚠️ cmdk's items drop the test id; an option is addressed by its role and its name.
  await demo.press("Control+K");
  const palette = modal("palette");
  await expect(palette).toBeVisible();
  await demo.dwell(600);
  await demo.type("ingest");
  const hit = palette.getByRole("option", { name: /ingest/i }).first();
  await expect(hit).toBeVisible();
  await markSettled(palette);
  await demo.dwell(1000);
  await demo.click(hit, { aim: "text" });
  await expect(page.getByTestId("ingest-chart").first()).toBeVisible();
  await demo.chapter("Kafka ingest");
  demo.shot("ingest");
  await demo.dwell(1600);
  await demo.mark(page.getByTestId("pipeline-card").first().locator("xpath=.."));
  await demo.mark(page.getByTestId("ingest-chart").first());
  await demo.mark(page.getByTestId("ingest-chart").nth(1));
  await demo.mark(page.getByTestId("ingest-topics"));
  await demo.mark(page.getByTestId("ingest-groups"));
  await sweep(page.getByTestId("pipeline-card"), [0, 1, 2, 3], 650);
  await demo.moveTo(page.getByTestId("ingest-chart").first(), { dwell: 1600 });
  await demo.moveTo(page.getByTestId("ingest-chart").nth(1), { dwell: 1600 });
  await demo.moveTo(page.getByTestId("ingest-topics"), { dwell: 1000 });
  await demo.moveTo(page.getByTestId("ingest-groups"), { dwell: 1200 });

  await demo.click(view("hosts"));
  await expect(page.getByTestId("host-card").first()).toBeVisible();
  demo.shot("hosts");
  await demo.mark(page.getByTestId("host-card").first());
  await demo.dwell(2000);

  // ── 6 ── Traffic ─────────────────────────────────────────────────────────
  await demo.click(view("traffic"));
  await expect(page.getByTestId("traffic-site-card").first()).toBeVisible();
  await demo.chapter("Traffic");
  demo.shot("traffic");
  await demo.mark(page.getByTestId("traffic-overview"));
  await demo.dwell(1800);
  await demo.click(page.locator(`[data-testid="traffic-site-card"][data-site="${SITE}"]`), { aim: "text" });
  const site = page.getByTestId("traffic-site").first();
  await expect(site).toBeVisible();
  await demo.dwell(800);
  await demo.mark(site);
  await demo.dwell(2400);

  // ── 7 ── AI runs ─────────────────────────────────────────────────────────
  // The site card scoped the console to its front; every app's runs, not that one's.
  const all = page.getByTestId("rail-all");
  if ((await all.count()) > 0) {
    await demo.click(all);
    await expect(all).toHaveCount(0);
  }
  await demo.click(page.getByTestId("rail-ai-group"));
  await demo.dwell(500);
  await demo.click(view("traces"));
  await expect(page.getByTestId("run-row").first()).toBeVisible();
  await demo.chapter("AI runs");
  demo.shot("runs");
  await demo.mark(page.getByTestId("run-kpis"));
  await demo.dwell(1800);
  // A finished run whose gate failed: its spans, and the check that stopped it.
  const failed = page
    .getByTestId("run-row")
    .filter({ has: page.getByTestId("run-checks").filter({ hasText: /failed/i }) });
  const run = ((await failed.count()) > 0 ? failed : page.getByTestId("run-row")).first();
  await demo.click(run.getByTestId("run-open"), { aim: "text" });
  const waterfall = page.getByTestId("span-waterfall");
  await expect(waterfall).toBeVisible();
  await demo.mark(waterfall);
  await demo.dwell(1600);
  const spans = page.getByTestId("span-row");
  await demo.click(spans.nth(Math.min(2, (await spans.count()) - 1)), { aim: "text" });
  await demo.dwell(2000);

  await demo.park();
  await demo.dwell(1400);
});
