export type Column<Row> = {
  key: string;
  header: string;
  /** Right-aligned for anything counted or measured — a column of numbers is read down its units. */
  numeric?: boolean;
  render: (row: Row) => React.ReactNode;
};

export type DataTableProps<Row> = {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Attributes spread onto each row's `<tr>` — a `data-testid` family plus a stable companion. */
  rowAttrs?: (row: Row) => Record<string, string>;
  /** Classes for one row — a selection tint, an error ground. */
  rowClassName?: (row: Row) => string | false | null | undefined;
  /** The whole row under the pointer; the keyboard still needs a real button in one cell. */
  onRowClick?: (row: Row) => void;
  empty?: string;
  className?: string;
  /** The scroller's name — what a storyboard wheels, so it is per call site. */
  testId?: string;
};
