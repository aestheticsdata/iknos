/**
 * A value the source did not carry (IKN-127, handoff `ANSWERS.md` §13): an em dash in `slate-500`,
 * never an invented number. A whole group of missing values hides its block instead.
 */
export const MISSING = "—";

/** The formatted value, or the dash when there is none. `0` is a value. */
export const orMissing = <T>(value: T | null | undefined, format: (present: T) => string) =>
  value === null || value === undefined ? MISSING : format(value);

/** True when every value of a group is missing — the group's block is then hidden, not dashed. */
export const allMissing = (values: readonly unknown[]) =>
  values.every((value) => value === null || value === undefined);
