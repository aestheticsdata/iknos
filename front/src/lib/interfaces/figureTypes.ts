/** A displayed figure split around its one number, so the number can move and the rest stay. */
export type Figure = {
  prefix: string;
  value: number;
  suffix: string;
  /** Digits after the decimal point, as written. */
  decimals: number;
  /** `.` or `,`, as written; `.` when there is no fraction. */
  decimalMark: string;
  /** The grouping character as written (` `, ` `, `,`), or "" when the figure is not grouped. */
  group: string;
};
