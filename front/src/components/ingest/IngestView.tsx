"use client";

import { IngestCharts } from "@components/ingest/IngestCharts";
import { PipelineCards } from "@components/ingest/pipeline/PipelineCards";
import { GroupsTable } from "@components/ingest/tables/GroupsTable";
import { TopicsTable } from "@components/ingest/tables/TopicsTable";
import { EmptyState } from "@components/states/EmptyState";
import { EMPTY } from "@components/states/interfaces/stateTypes";
import { PolledState } from "@components/states/PolledState";
import { PIPELINE_TRANSPORT } from "@lib/collectorTypes";
import { ingestHealth } from "@lib/ingestKafka";
import { INGEST_HEALTH } from "@lib/interfaces/ingestKafkaTypes";
import { useIngestKafka } from "@lib/useIngestKafka";
import { cn } from "@lib/utils";
import { INGEST_TEXT } from "@text/ingest";

import type { IngestViewProps } from "@components/ingest/interfaces/ingestScreenTypes";

const HEALTH_CHIP = {
  [INGEST_HEALTH.healthy]: "bg-emerald-500/15 text-emerald-400",
  [INGEST_HEALTH.lagging]: "bg-amber-500/15 text-amber-300",
  [INGEST_HEALTH.down]: "bg-red-500/15 text-red-400",
} as const;

/**
 * Ingest (IKN-144, `18-ingest-kafka.png`): the Kafka pipeline between the collector and MySQL —
 * four steps with the rate between them, 24 h of produced vs consumed and of the writer's lag
 * against its alert line, the topics and the consumer groups. On the `direct` transport there is no
 * pipeline, and the page says so.
 */
export const IngestView = ({ sources }: IngestViewProps) => {
  const polled = useIngestKafka();
  const data = polled.data;
  const health = data === null ? null : ingestHealth(data, Date.now());

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="ingest-view"
    >
      <header className="flex flex-none flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{INGEST_TEXT.title}</h1>
        <span className="text-sm text-slate-400">{INGEST_TEXT.subtitle}</span>
        {health !== null && data?.transport === PIPELINE_TRANSPORT.kafka ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-mono text-micro transition-colors duration-200",
              HEALTH_CHIP[health],
            )}
            data-testid="ingest-health"
          >
            {INGEST_TEXT.health[health]}
          </span>
        ) : null}
      </header>

      {data === null ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={polled} />
        </section>
      ) : data.transport === PIPELINE_TRANSPORT.direct ? (
        <EmptyState
          kind={EMPTY.setup}
          title={INGEST_TEXT.notSetUpTitle}
          body={INGEST_TEXT.notSetUpBody}
        />
      ) : (
        <>
          <PipelineCards
            data={data}
            sources={sources}
          />
          <IngestCharts data={data} />
          <div className="grid flex-none gap-4 xl:grid-cols-2">
            <TopicsTable topics={data.topics} />
            <GroupsTable groups={data.groups} />
          </div>
        </>
      )}
    </div>
  );
};
