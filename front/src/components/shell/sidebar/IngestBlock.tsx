"use client";

import { StoragePanel } from "@components/chassis/StoragePanel";
import { Pending } from "@components/legacyUi/Pending";
import { ErrorState } from "@components/states/ErrorState";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@components/ui/dialog";
import { KAFKA_LAG_WARN } from "@lib/collectorTypes";
import { useModalOpen } from "@lib/commandState";
import { formatBytes, formatCount } from "@lib/format";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useCollectorStatus, useCollectorStorage } from "@lib/useCollector";
import { cn } from "@lib/utils";
import { CHASSIS_TEXT } from "@text/chassis";
import { SHELL_TEXT } from "@text/shell";
import { useState } from "react";

/**
 * The sidebar's `INGEST · 60M` block (IKN-128, from the rail card of IKN-24): a bar per minute of
 * lines collected, the Kafka writer's lag, the hour's count and bytes. A click opens the storage
 * panel. Nothing is drawn before the collector's first reading: flat bars at zero would say nothing
 * is being collected.
 */
export const IngestBlock = () => {
  const { status } = useCollectorStatus();
  const [open, setOpen] = useState(false);
  useModalOpen(open);
  const { storage, loading, reload } = useCollectorStorage(open);
  const rate = status?.rate ?? null;
  const lag = status?.pipeline.writerLag ?? null;
  const peak = Math.max(1, ...(rate?.perMinute ?? []));
  // Minute slots are positional: the same slot is the same minute ago, newest last and still filling.
  const bars = (rate?.perMinute ?? []).map((value, i, all) => ({
    value,
    slot: `m${i}`,
    filling: i === all.length - 1,
  }));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={SHELL_TEXT.ingestOpen}
        className="flex w-full flex-col gap-2 rounded-lg border border-ink-800 bg-ink-900 p-2.5 text-left transition-colors duration-150 hover:border-slate-700 group-data-[collapsible=icon]:hidden"
        data-testid="ingest-card"
        data-tour={TOUR_ANCHOR.ingest}
      >
        <span className="flex items-baseline justify-between font-mono text-micro tracking-wider uppercase">
          <span className="text-slate-400">{SHELL_TEXT.ingest}</span>
          {lag !== null ? (
            <span
              className={cn(
                "normal-case transition-colors duration-200",
                lag > KAFKA_LAG_WARN ? "text-amber-300" : "text-emerald-400",
              )}
            >
              {SHELL_TEXT.kafkaLag(formatCount(lag))}
            </span>
          ) : null}
        </span>
        {rate === null ? (
          <span className="text-xs text-slate-500">{SHELL_TEXT.ingestNothingYet}</span>
        ) : (
          <>
            <span
              className="flex h-6 items-end gap-px"
              aria-hidden="true"
            >
              {bars.map(({ value, slot, filling }) => (
                <span
                  key={slot}
                  className={cn(
                    "flex-1 rounded-t-xs bg-cyan-600 transition-[height] duration-300",
                    filling && "opacity-60",
                  )}
                  style={{ height: `${Math.max(4, (value / peak) * 100)}%` }}
                />
              ))}
            </span>
            <span
              className="flex justify-between font-mono text-micro text-slate-300 tabular-nums"
              data-testid="ingest-reading"
            >
              <span>{SHELL_TEXT.ingestEvents(formatCount(rate.lines))}</span>
              <span>{formatBytes(rate.bytes)}</span>
            </span>
          </>
        )}
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
      >
        <DialogContent
          className="max-w-3xl border-ink-800 bg-ink-900"
          data-testid="storage-modal"
        >
          <DialogHeader>
            <DialogTitle className="font-display">{CHASSIS_TEXT.storageTitle}</DialogTitle>
          </DialogHeader>
          {storage !== null ? (
            <StoragePanel storage={storage} />
          ) : loading ? (
            <p className="text-sm text-slate-400">
              <Pending>{CHASSIS_TEXT.storageLoading}</Pending>
            </p>
          ) : (
            <ErrorState
              title={CHASSIS_TEXT.storageFailed}
              onRetry={reload}
              retryLabel={CHASSIS_TEXT.storageRetry}
              copyLabel=""
              className="p-0"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
