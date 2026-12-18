/**
 * Contrast gate for the two ramps — the checklist item "contraste vérifié sur les deux surfaces
 * pour les quatre couleurs d'état", turned into something that can be re-run.
 *
 * Values are read out of `styles/tokens/colors.css` rather than copied here, so a token edited
 * without re-checking is caught instead of silently drifting away from a number in a comment.
 *
 * The four state colours are enforced, and so is the ink on each tinted fill — see `FILLS`, which
 * exists because the state-colour loop was never asking about those and one of them was failing.
 * The text ramp is reported but not enforced: `text-dim` is
 * deliberately de-emphasised on both ramps and raising it to 4.5 would flatten a hierarchy the
 * design asked for — that is a design decision, not a lint failure, and it is listed so nobody
 * has to rediscover it.
 */
import { readFileSync } from "node:fs";

const AA_TEXT = 4.5;

const read = (file) => readFileSync(new URL(`../styles/tokens/${file}`, import.meta.url), "utf8");

/** The dark theme is the default set; the light theme is the same set with `light.css` laid over it. */
const base = ["colors.css", "charts.css"].map(read).join("\n");
const SHEETS = { dark: [base], light: [read("light.css"), base] };

let sheets = SHEETS.dark;

/** A token's hex in the theme being checked, following `var(--color-…)` aliases (IKN-86). */
const token = (name) => {
  const pattern = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6}|var\\(--color-([a-z0-9-]+)\\))`);
  for (const css of sheets) {
    const match = css.match(pattern);
    if (match) return match[2] ? token(match[2]) : match[1];
  }
  throw new Error(`token not found: --color-${name}`);
};

const toLinear = (channel) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex) => {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const STATES = ["accent", "warn", "error", "info"];
const RAMPS = {
  work: ["work-surface", "work-inset"],
  chassis: ["chassis-deep", "chassis-surface", "chassis-raised"],
};

let failed = 0;

for (const theme of Object.keys(SHEETS)) {
  sheets = SHEETS[theme];
  console.log(`\n══ ${theme} theme ══`);

  for (const [ramp, backgrounds] of Object.entries(RAMPS)) {
    console.log(`\n${ramp} — state colours (need ${AA_TEXT}:1 as text)`);
    for (const state of STATES) {
      const fg = token(`${ramp}-${state}`);
      // The worst background is the one the eye has least room against, and it is the only one
      // worth asserting: clearing it clears the others by construction.
      const worst = Math.min(...backgrounds.map((bg) => ratio(fg, token(bg))));
      const ok = worst >= AA_TEXT;
      if (!ok) failed++;
      console.log(`  ${`${ramp}-${state}`.padEnd(16)} ${fg}  worst ${worst.toFixed(2)}  ${ok ? "ok" : "FAIL"}`);
    }
  }

  /**
   * The tinted fills, and the ink each one actually carries — IKN-13.
   *
   * The loop above checks the four state colours against the *ramp's own* backgrounds, which is the
   * right question for text on a card and the wrong one for the service header's pills: those are the
   * one place on the work surface where a state is read as an area, so their ink sits on a tint the
   * gate had never heard of. `work-error` on `work-error-bg` measures 3.98:1 — below the bar, on a
   * pairing nothing was checking, which is exactly how a gate stops being a gate.
   *
   * Listed as pairs rather than derived, because the pairing is a design decision: the ink on a tint
   * is `work-text`, and the hue is carried by the fill and by the dot beside it.
   *
   * Only `work-text` is enforced, deliberately. The dimmed key of a chip is `work-text-dim`, which is
   * below AA on every background in the product and is the same design decision the text ramp below
   * records — a hierarchy the design asked for, not a lint failure. What has to be readable is the
   * value, and the value is `work-text`.
   */
  const FILLS = [
    ["work-text", "work-ok-bg"],
    ["work-text", "work-error-bg"],
  ];

  console.log(`\ntinted fills — ink on a state background (need ${AA_TEXT}:1 as text)`);
  for (const [ink, fill] of FILLS) {
    const measured = ratio(token(ink), token(fill));
    const ok = measured >= AA_TEXT;
    if (!ok) failed++;
    console.log(`  ${`${ink} on ${fill}`.padEnd(34)} ${measured.toFixed(2)}  ${ok ? "ok" : "FAIL"}`);
  }

  /**
   * The chart language's inks (IKN-86): every label a chart prints on the work surface, the series
   * colours its totals are printed in, and the three inks of the dark tooltip on its own ground.
   */
  const CHART_TEXT = [
    ["chart-ref", "work-surface"],
    ["chart-label-muted", "work-surface"],
    ["chart-visitors-ink", "work-surface"],
    ["chart-views-ink", "work-surface"],
    ["chart-bots-ink", "work-surface"],
    ["chart-error-ink", "work-surface"],
    ["chart-tip-fg", "chart-tip-bg"],
    ["chart-tip-label", "chart-tip-bg"],
    ["chart-tip-muted", "chart-tip-bg"],
  ];

  console.log(`\nchart labels — ink on its ground (need ${AA_TEXT}:1 as text)`);
  for (const [ink, ground] of CHART_TEXT) {
    const measured = ratio(token(ink), token(ground));
    const ok = measured >= AA_TEXT;
    if (!ok) failed++;
    console.log(`  ${`${ink} on ${ground}`.padEnd(34)} ${measured.toFixed(2)}  ${ok ? "ok" : "FAIL"}`);
  }

  console.log("\ntext ramp — reported, not enforced (see the note at the top of this file)");
  for (const [ramp, backgrounds] of Object.entries(RAMPS)) {
    for (const name of ["text", "text-muted", "text-dim"]) {
      const fg = token(`${ramp}-${name}`);
      const worst = Math.min(...backgrounds.map((bg) => ratio(fg, token(bg))));
      console.log(
        `  ${`${ramp}-${name}`.padEnd(20)} ${fg}  worst ${worst.toFixed(2)}  ${worst >= AA_TEXT ? "ok" : "below AA"}`,
      );
    }
  }
}

/**
 * Theme D (IKN-127, `docs/design/theme-d/`). Its surfaces are the four `ink-*` tokens, read from
 * `tokens/shadcn.css`; its inks are Tailwind's default palette, whose hexes are listed here because
 * Tailwind v4 ships them as `oklch()` and this script measures hex. The values are the ones the
 * handoff's README names.
 *
 * Chip backgrounds are translucent (`red-500/15`), so the ink is measured against the tint laid over
 * the card it sits on (`ink-900`), which is what the eye actually gets.
 */
const shadcnCss = read("shadcn.css");
const ink = (step) => {
  const match = shadcnCss.match(new RegExp(`--color-ink-${step}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`token not found: --color-ink-${step}`);
  return match[1];
};

const TW = {
  "slate-200": "#e2e8f0",
  "slate-300": "#cbd5e1",
  "slate-400": "#94a3b8",
  "slate-500": "#64748b",
  "cyan-400": "#22d3ee",
  "cyan-950": "#083344",
  "emerald-300": "#6ee7b7",
  "emerald-950": "#022c22",
  "amber-300": "#fcd34d",
  "amber-500": "#f59e0b",
  "red-400": "#f87171",
  "red-500": "#ef4444",
};

/** `top` at `alpha` laid over `ground`, as the browser composites it. */
const over = (top, alpha, ground) => {
  const channels = (hex) => [0, 2, 4].map((i) => Number.parseInt(hex.slice(1 + i, 3 + i), 16));
  const [a, b] = [channels(top), channels(ground)];
  return `#${a
    .map((c, i) =>
      Math.round(c * alpha + b[i] * (1 - alpha))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

const SURFACES = { "ink-950": ink(950), "ink-900": ink(900), "ink-850": ink(850) };
const THEME_D = [
  ...["slate-200", "slate-300", "slate-400"].flatMap((fg) => Object.keys(SURFACES).map((bg) => [fg, bg])),
  ["cyan-400", "ink-950"],
  ["cyan-400", "ink-900"],
  ["red-400", "ink-900"],
  ["amber-300", "ink-900"],
  ["emerald-300", "ink-900"],
];
const THEME_D_CHIPS = [
  ["cyan-400 on cyan-950 (active nav, LIVE)", TW["cyan-400"], TW["cyan-950"]],
  ["cyan-950 on cyan-400 (primary button)", TW["cyan-950"], TW["cyan-400"]],
  ["emerald-300 on emerald-950", TW["emerald-300"], TW["emerald-950"]],
  ["amber-300 on amber-500/15", TW["amber-300"], over(TW["amber-500"], 0.15, SURFACES["ink-900"])],
  ["red-400 on red-500/15", TW["red-400"], over(TW["red-500"], 0.15, SURFACES["ink-900"])],
];

console.log(`\n══ theme D ══\n\ntext on surfaces (need ${AA_TEXT}:1)`);
for (const [fg, bg] of THEME_D) {
  const measured = ratio(TW[fg], SURFACES[bg]);
  const ok = measured >= AA_TEXT;
  if (!ok) failed++;
  console.log(`  ${`${fg} on ${bg}`.padEnd(34)} ${measured.toFixed(2)}  ${ok ? "ok" : "FAIL"}`);
}
console.log(`\nchips and buttons (need ${AA_TEXT}:1)`);
for (const [name, fg, bg] of THEME_D_CHIPS) {
  const measured = ratio(fg, bg);
  const ok = measured >= AA_TEXT;
  if (!ok) failed++;
  console.log(`  ${name.padEnd(42)} ${measured.toFixed(2)}  ${ok ? "ok" : "FAIL"}`);
}
// The missing-value dash is a mark, not text to read — reported only.
console.log(
  `\n  slate-500 dash on ink-900 (reported)        ${ratio(TW["slate-500"], SURFACES["ink-900"]).toFixed(2)}`,
);

if (failed > 0) {
  console.error(`\n${failed} pairing(s) below ${AA_TEXT}:1.`);
  process.exit(1);
}
console.log(
  "\nAll state colours clear AA on both surfaces of their ramp, and on the tints they are used over, in both themes.",
);
