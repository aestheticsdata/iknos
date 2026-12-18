import { MISSING, orMissing } from "@lib/missing";

/** The props of `MissingValue`: a value that may be absent, and how to print it when present. */
type MissingValueProps<T> = {
  value: T | null | undefined;
  format: (present: T) => string;
};

/**
 * A value, or the slate-500 em dash when the source did not carry it (IKN-127, `ANSWERS.md` §13).
 */
export const MissingValue = <T,>({ value, format }: MissingValueProps<T>) => {
  const text = orMissing(value, format);
  return text === MISSING ? <span className="text-slate-500">{MISSING}</span> : <>{text}</>;
};
