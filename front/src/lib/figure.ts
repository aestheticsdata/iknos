import type { Figure } from "@lib/interfaces/figureTypes";

/**
 * KPI figures as text (IKN-146): `1 618`, `21%`, `382 ms`, `1.2 GB`, `$4.20`, `lag 0`. A count-up
 * needs the number inside, and the figure back in the same spelling at every step — same grouping,
 * same decimals, same unit — or the card would jitter between formats while it counts.
 */
const NUMBER = /-?\d{1,3}(?:([ {3},])\d{3})+(?:([.,])(\d+))?|-?\d+(?:([.,])(\d+))?/;

/** The figure's one number and what surrounds it; null when there is none, or more than one. */
export function splitFigure(text: string): Figure | null {
  const match = NUMBER.exec(text);
  if (match === null) return null;
  const rest = text.slice(match.index + match[0].length);
  if (/\d/.test(rest) || /\d/.test(text.slice(0, match.index))) return null;
  const group = match[1] ?? "";
  const decimalMark = match[2] ?? match[4] ?? ".";
  const fraction = match[3] ?? match[5] ?? "";
  const whole = (group ? match[0].split(group).join("") : match[0]).split(decimalMark)[0];
  return {
    prefix: text.slice(0, match.index),
    value: Number(`${whole}${fraction ? `.${fraction}` : ""}`),
    suffix: rest,
    decimals: fraction.length,
    decimalMark,
    group,
  };
}

/** The figure written again around `value`, in its own spelling. */
export function formatFigure(figure: Figure, value: number): string {
  const fixed = Math.abs(value).toFixed(figure.decimals);
  const [whole, fraction] = fixed.split(".");
  const grouped = figure.group ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, figure.group) : whole;
  const sign = value < 0 && Number(fixed) !== 0 ? "-" : "";
  return `${figure.prefix}${sign}${grouped}${fraction ? `${figure.decimalMark}${fraction}` : ""}${figure.suffix}`;
}

/** easeOutCubic: fast out of the start, settling on the target, as PFA's counters do. */
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
