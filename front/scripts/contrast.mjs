/**
 * Contrast gate for theme D (IKN-138; it checked the two old ramps before).
 *
 * The values are read from `styles/tokens/shadcn.css`, not copied here, so a token edited without
 * re-checking it fails this script instead of drifting away from a number in a comment. Every text
 * ink shadcn pairs with a ground must clear WCAG AA (4.5:1) on that ground, and the text inks the
 * screens use on cards (foreground, muted-foreground, primary) must clear it on ink-950 and ink-900.
 */
import { readFileSync } from "node:fs";

const AA_TEXT = 4.5;
const css = readFileSync(new URL("../styles/tokens/shadcn.css", import.meta.url), "utf8");

const value = (name) => {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`--${name} has no hex value in shadcn.css`);
  return match[1];
};

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** [ink, ground]: shadcn's own pairs, then the card inks on both grounds. */
const PAIRS = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary", "background"],
  ["primary", "card"],
];

let failed = 0;
for (const [ink, ground] of PAIRS) {
  const r = ratio(value(ink), value(ground));
  const ok = r >= AA_TEXT;
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${ink} on ${ground}: ${r.toFixed(2)}:1`);
}

if (failed > 0) {
  console.error(`\n${failed} pair(s) under ${AA_TEXT}:1`);
  process.exit(1);
}
