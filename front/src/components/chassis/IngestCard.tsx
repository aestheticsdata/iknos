"use client";

import { BucketBars } from "@components/charts/BucketBars";
import { Modal } from "@components/legacyUi/Modal";
import { MODAL_SIZE } from "@components/legacyUi/modalSize";
import { Pending } from "@components/legacyUi/Pending";
import { Tooltip } from "@components/legacyUi/Tooltip";
import { CHART_SURFACE } from "@lib/charts/chartSurface";
import { METRIC } from "@lib/charts/metricTokens";
import { KAFKA_LAG_WARN } from "@lib/collectorTypes";
import { formatBytes, formatCount } from "@lib/format";
import { TOUR_ANCHOR } from "@lib/tourState";
import { useCollectorStatus, useCollectorStorage } from "@lib/useCollector";
import { CHASSIS_TEXT } from "@text/chassis";
import { useState } from "react";
import { StoragePanel } from "./StoragePanel";

/**
 * The rail's `INGEST · 60m` card, and the door to the storage panel (IKN-24).
 *
 * The mockup's card carries a sparkline, an event count and a byte figure. Two of those come from
 * the collector's own memory; the third — how much the database is costing — is a query, so it
 * lives behind the click rather than in the rail. Chrome that is on screen permanently should not
 * be running `information_schema` scans.
 *
 * **The card is absent until the collector has something to report**, rather than drawn flat at
 * zero. A rail card showing a straight line and `0 ev` says "nothing is being collected" in the
 * same shape as "I started thirty seconds ago", and the second of those is not news.
 */
export const IngestCard = () => {
  const { status } = useCollectorStatus();
  const [open, setOpen] = useState(false);
  const { storage, loading, reload } = useCollectorStorage(open);

  const rate = status?.rate ?? null;

  return (
    <section
      className="mx-1 rounded-card border border-chassis-border bg-chassis-inset px-2.5 py-2 max-rail:mx-0 max-rail:px-1"
      data-testid="ingest-card"
      data-tour={TOUR_ANCHOR.ingest}
    >
      <Tooltip
        mode="hover"
        content={CHASSIS_TEXT.ingestOpen}
        className="flex w-full"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full flex-col gap-1.5 text-left"
          data-testid="ingest-open"
        >
          <span className="flex items-baseline gap-1 text-kicker tracking-kicker text-chassis-text-dim uppercase">
            <span>{CHASSIS_TEXT.ingest}</span>
            <span aria-hidden>·</span>
            <span>{CHASSIS_TEXT.ingestWindow}</span>
          </span>

          {rate === null ? (
            /* No reading yet, so no bars to draw. This says why, so
               the gap reads as a state rather than as a component that failed to render. */
            <span className="text-micro text-chassis-text-dim max-rail:sr-only">{CHASSIS_TEXT.ingestNothingYet}</span>
          ) : (
            <>
              {/* A count per minute, so sixty bars of a minute (IKN-86); the newest is still filling. */}
              <BucketBars
                series={{
                  values: rate.perMinute,
                  metric: METRIC.sparkActive,
                  partialIndex: rate.perMinute.length > 0 ? rate.perMinute.length - 1 : null,
                }}
                height={23}
                surface={CHART_SURFACE.chassis}
                label={CHASSIS_TEXT.ingestEvents(formatCount(rate.lines))}
                className="w-full max-rail:hidden"
              />
              {/* Here only once the collector has a reading — what a take waits for before it films the rail. */}
              <span
                className="flex w-full justify-between text-micro tabular-nums text-chassis-text-dim max-rail:flex-col max-rail:items-center max-rail:gap-0.5"
                data-testid="ingest-reading"
              >
                <span>{CHASSIS_TEXT.ingestEvents(formatCount(rate.lines))}</span>
                <span>{formatBytes(rate.bytes)}</span>
              </span>
            </>
          )}

          {/*
           * The pipeline between reading and storing (IKN-117): `direct`, or `kafka` and how far the
           * writer is behind the topic. The lag is left out while the broker has not been read,
           * rather than shown as a reassuring zero.
           */}
          {status !== null && (
            <span
              className="flex w-full justify-between text-micro tabular-nums text-chassis-text-dim max-rail:sr-only"
              data-testid="ingest-pipeline"
            >
              <span>
                {CHASSIS_TEXT.ingestTransport} {status.pipeline.transport}
              </span>
              {status.pipeline.writerLag !== null && (
                <span
                  className={`transition-colors duration-200 ${status.pipeline.writerLag > KAFKA_LAG_WARN ? "text-chassis-warn" : ""}`}
                >
                  {CHASSIS_TEXT.ingestWriterLag(formatCount(status.pipeline.writerLag))}
                </span>
              )}
            </span>
          )}

          {/* A record in the dead-letter topic is a line not in the database: shown, like drops, only when there is one. */}
          {status !== null && status.pipeline.deadLetters !== null && status.pipeline.deadLetters > 0 && (
            <span className="text-micro text-chassis-error max-rail:sr-only">
              {CHASSIS_TEXT.ingestDeadLetters(formatCount(status.pipeline.deadLetters))}
            </span>
          )}

          {/*
           * Drops are the one counter here that is an actual fault — lines that existed and are now
           * gone — so they are shown whenever they are non-zero, and never otherwise. They do not
           * colour the pastille (see `healthOf`), because the count is cumulative from process start
           * and would leave permanent chrome amber for days after a single burst.
           */}
          {status !== null && status.dropped > 0 && (
            <span className="text-micro text-chassis-error max-rail:sr-only">
              {CHASSIS_TEXT.ingestDropped(formatCount(status.dropped))}
            </span>
          )}
        </button>
      </Tooltip>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        // Six dialogs sit closed in the DOM at once; this is how the film tells this one apart.
        testId="storage-modal"
        // A table name is the row's identity; at the narrow chassis the longest ones were cut.
        size={MODAL_SIZE.roomy}
        tag={CHASSIS_TEXT.storageTag}
        title={CHASSIS_TEXT.storageTitle}
        hint={status === null ? undefined : CHASSIS_TEXT.storageFiles(status.files.length)}
      >
        {storage !== null ? (
          <StoragePanel storage={storage} />
        ) : loading ? (
          <p className="text-row text-chassis-text-dim">
            <Pending>{CHASSIS_TEXT.storageLoading}</Pending>
          </p>
        ) : (
          <p className="flex items-center gap-2 text-row text-chassis-text-muted">
            {CHASSIS_TEXT.storageFailed}
            <button
              type="button"
              onClick={reload}
              data-testid="ingest-retry"
              className="text-chassis-info underline"
            >
              {CHASSIS_TEXT.storageRetry}
            </button>
          </p>
        )}
      </Modal>
    </section>
  );
};
