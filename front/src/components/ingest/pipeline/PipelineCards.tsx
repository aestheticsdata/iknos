import { PIPELINE_TONE } from "@components/ingest/interfaces/ingestScreenTypes";
import { PipelineCard } from "@components/ingest/pipeline/PipelineCard";
import { formatCount } from "@lib/format";
import { lagHealth, perSecond, WRITER_GROUP } from "@lib/ingestKafka";
import { INGEST_HEALTH } from "@lib/interfaces/ingestKafkaTypes";
import { MISSING } from "@lib/missing";
import { INGEST_TEXT } from "@text/ingest";

import type { IngestReadingProps } from "@components/ingest/interfaces/ingestScreenTypes";

const DAY_MS = 86_400_000;
const LAG_TONE = {
  [INGEST_HEALTH.healthy]: PIPELINE_TONE.ok,
  [INGEST_HEALTH.lagging]: PIPELINE_TONE.warn,
  [INGEST_HEALTH.down]: PIPELINE_TONE.bad,
} as const;

const rate = (total: number | null) => {
  const value = perSecond(total, DAY_MS);
  return value === null
    ? null
    : INGEST_TEXT.ratePerSecond(value < 10 ? value.toFixed(1) : formatCount(Math.round(value)));
};

/** Sources → Kafka → Collector → Storage (IKN-144), each with the 24 h rate flowing to the next. */
export const PipelineCards = ({ data, sources }: IngestReadingProps) => {
  const partitions = data.topics.reduce((sum, topic) => sum + topic.partitions, 0);
  const writer = data.groups.find((group) => group.groupId === WRITER_GROUP);

  return (
    <div className="grid flex-none gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <PipelineCard
        label={INGEST_TEXT.sources}
        value={formatCount(sources)}
        detail={INGEST_TEXT.sourcesDetail(sources)}
        rate={rate(data.produced)}
      />
      <PipelineCard
        label={INGEST_TEXT.kafka}
        value={data.brokers === null ? MISSING : INGEST_TEXT.brokers(data.brokers)}
        detail={INGEST_TEXT.kafkaDetail(data.topics.length, partitions)}
        rate={rate(data.consumed)}
        tone={data.brokers === null ? PIPELINE_TONE.bad : PIPELINE_TONE.ok}
      />
      <PipelineCard
        label={INGEST_TEXT.collector}
        value={INGEST_TEXT.lagValue(data.writerLag === null ? MISSING : formatCount(data.writerLag))}
        detail={INGEST_TEXT.collectorDetail(writer?.members ?? 0)}
        rate={rate(data.stored)}
        tone={LAG_TONE[lagHealth(data.writerLag, data.lagAlert)]}
      />
      <PipelineCard
        label={INGEST_TEXT.storage}
        value={INGEST_TEXT.storageValue(data.stored === null ? MISSING : formatCount(data.stored))}
        detail={INGEST_TEXT.storageDetail(
          data.duplicates === null ? MISSING : formatCount(data.duplicates),
          data.deadLettered === null ? MISSING : formatCount(data.deadLettered),
        )}
        rate={null}
        tone={(data.deadLettered ?? 0) > 0 ? PIPELINE_TONE.warn : PIPELINE_TONE.ok}
      />
    </div>
  );
};
