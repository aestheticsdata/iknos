"use client";

import { formatBytes } from "@lib/format";
import { timeLabel } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { CHASSIS_TEXT } from "@text/chassis";

import type { StoragePanelProps } from "@components/hosts/interfaces/hostsScreenTypes";
import type { StorageTable } from "@lib/collectorTypes";

/**
 * *Storage & retention* — one row per table, and a footer that says when the disk gets swept
 * (IKN-24).
 *
 * The mockup drew `4.2 GB` against `14d` as decoration and put this panel in the alerts view,
 * which is M3. Every number here is measured, and until the alerts view exists the panel is
 * reached from the ingest card in the rail — the same neighbourhood, and the component moves
 * across unchanged when IKN-15 builds its real home.
 *
 * Rendered on the chassis surface because it lives in an overlay, not on the work surface.
 */
export const StoragePanel = ({ storage }: StoragePanelProps) => {
  /*
   * The same clock as the log panel and the top bar's own — IKN-38's rule, and this panel is
   * exactly where breaking it would show. `computedAt` is an ISO instant in UTC; slicing the
   * characters out of it printed `19:57` two inches under a clock reading `21:57`, which reads as
   * the panel being two hours stale rather than as two formatters disagreeing.
   */
  const { tz } = useZone();
  // The bars are relative to the biggest table, not to the disk: `log_entry` against a 20 GB
  // volume is a sliver next to four slivers, and the panel's job is to show which table is the
  // one growing. Absolute pressure is the footer's line.
  const largest = Math.max(...storage.tables.map((t) => t.bytes), 1);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-2.5"
      data-testid="storage-panel"
    >
      {/*
       * One grid for the whole table, each row a subgrid of it: the name column is as wide as the
       * longest name rather than a fixed width that cut `alert_state_change`, and the bar takes
       * what is left — which is also what lets the panel narrow on a phone without losing a name.
       */}
      <ul className="ik-scroll grid min-h-0 flex-1 grid-cols-[auto_1fr_auto_auto] content-start gap-x-3 gap-y-1.5 overflow-y-auto pr-1">
        {storage.tables.map((table) => (
          <Row
            key={table.name}
            table={table}
            share={table.bytes / largest}
          />
        ))}
      </ul>

      <footer className="flex flex-none flex-wrap gap-x-2 gap-y-1 border-t border-ink-800 pt-2 text-micro text-slate-500">
        {storage.disk && (
          <span>
            {CHASSIS_TEXT.storageDisk(
              formatBytes(storage.disk.totalBytes - storage.disk.freeBytes),
              formatBytes(storage.disk.totalBytes),
            )}
          </span>
        )}
        <Sep />
        <span>{CHASSIS_TEXT.storagePurge(storage.purgeAt)}</span>
        <Sep />
        {/*
         * The oldest partition is the retention window as MySQL actually holds it, rather than as
         * the configuration claims — the one number that says whether the nightly job is really
         * running. Absent until the first pass has completed, and it says so rather than showing
         * today's date.
         */}
        <span>
          {storage.oldestPartition === null
            ? CHASSIS_TEXT.storageNoPartition
            : CHASSIS_TEXT.storageOldest(storage.oldestPartition)}
        </span>
        <Sep />
        {/* The reading is cached for minutes at a time. A panel that hid that would be claiming a
            freshness it does not have. */}
        <span className="ik-zone-flash ik-zone-lift">
          {CHASSIS_TEXT.storageReadAt(timeLabel(Date.parse(storage.computedAt), 60_000, tz))}
        </span>
      </footer>
    </div>
  );
};

const Sep = () => (
  <span
    aria-hidden
    className="text-slate-600"
  >
    ·
  </span>
);

const Row = ({ table, share }: { table: StorageTable; share: number }) => (
  <li
    className="col-span-full grid grid-cols-subgrid items-center text-xs text-slate-400"
    data-testid="storage-row"
    data-table={table.name}
  >
    <span className="text-slate-100">{table.name}</span>
    {/*
     * `aria-hidden`, because the bar is a second rendering of the number sitting next to it. A
     * screen reader announcing "72 percent" and then "4.2 GB" reports one fact twice, in two units,
     * and neither is the one that was asked for.
     */}
    <span
      aria-hidden
      className="h-1 overflow-hidden rounded-full bg-ink-950"
    >
      <span
        className="block h-full bg-cyan-500 transition-[width] duration-500 ease-data motion-safe:animate-draw-x"
        // Percentages of a parent width are the one thing Tailwind cannot express as a class here:
        // the value is data, and a class built from it is a class the scanner never emits.
        style={{ width: `${Math.max(share * 100, 1)}%` }}
      />
    </span>
    <span className="text-right tabular-nums">{formatBytes(table.bytes)}</span>
    <span className="text-right tabular-nums text-slate-500">
      {table.retentionDays === null ? CHASSIS_TEXT.storageForever : `${table.retentionDays}d`}
    </span>
  </li>
);
