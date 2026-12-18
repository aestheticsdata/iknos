import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@components/ui/table";
import { cn } from "@lib/utils";

import type { DataTableProps } from "@components/table/interfaces/dataTableTypes";

/**
 * A column-driven table on shadcn's `Table` (theme D): route lists, issue lists, AI runs.
 *
 * Mono, tabular figures, a sticky heading band, and horizontal overflow scrolling inside the table
 * rather than widening the page. `rowAttrs` is the only way to address a row from the demo film —
 * `rowKey` is consumed by React and never reaches the DOM; `testId` names the scroller.
 */
export const DataTable = <Row,>({
  columns,
  rows,
  rowKey,
  rowAttrs,
  rowClassName,
  onRowClick,
  empty = "Nothing to show.",
  className,
  testId = "data-table",
}: DataTableProps<Row>) => (
  <div
    // shadcn's `Table` brings its own horizontally scrolling container; this box only names it.
    className={cn("min-w-0", className)}
    data-testid={testId}
  >
    <Table className="font-mono text-xs tabular-nums">
      <TableHeader>
        <TableRow className="border-ink-800 hover:bg-transparent">
          {columns.map((column) => (
            <TableHead
              key={column.key}
              scope="col"
              className={cn(
                "sticky top-0 h-8 bg-ink-950 px-3 font-normal text-slate-500",
                column.numeric && "text-right",
              )}
            >
              {column.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow
            key={rowKey(row)}
            className={cn("border-ink-800 hover:bg-ink-850", onRowClick && "cursor-pointer", rowClassName?.(row))}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            {...rowAttrs?.(row)}
          >
            {columns.map((column) => (
              <TableCell
                key={column.key}
                className={cn("px-3 py-1.5 align-top whitespace-normal text-slate-100", column.numeric && "text-right")}
              >
                {column.render(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
        {rows.length === 0 && (
          <TableRow className="hover:bg-transparent">
            <TableCell
              colSpan={columns.length}
              className="px-3 py-4 text-center text-slate-500"
            >
              {empty}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  </div>
);
