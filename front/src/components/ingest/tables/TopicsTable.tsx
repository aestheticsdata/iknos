import { formatCount } from "@lib/format";
import { MISSING } from "@lib/missing";
import { INGEST_TEXT } from "@text/ingest";

import type { TopicsTableProps } from "@components/ingest/interfaces/ingestScreenTypes";

/** The pipeline's topics (IKN-144): partitions, write rate over the last hour, kept, retention, lag. */
export const TopicsTable = ({ topics }: TopicsTableProps) => (
  <section
    className="flex min-w-0 flex-col rounded-xl border border-ink-800 bg-ink-900"
    data-testid="ingest-topics"
  >
    <h2 className="px-4 pt-4 pb-2 text-sm font-medium text-slate-200">{INGEST_TEXT.topicsTitle}</h2>
    <div className="ik-scroll-x overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-ink-800 text-slate-500">
          <tr>
            <th className="px-4 py-2 font-normal">{INGEST_TEXT.colTopic}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colPartitions}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colIn}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colKept}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colRetention}</th>
            <th className="px-4 py-2 text-right font-normal">{INGEST_TEXT.colLag}</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {topics.map((topic) => (
            <tr
              key={topic.name}
              className="border-b border-ink-850 transition-colors duration-150 last:border-0 hover:bg-ink-850"
            >
              <td className="px-4 py-2 text-slate-200">{topic.name}</td>
              <td className="px-4 py-2 text-right text-slate-300">{topic.partitions}</td>
              <td className="px-4 py-2 text-right text-slate-300">
                {topic.inPerSecond === null ? MISSING : topic.inPerSecond.toFixed(1)}
              </td>
              <td className="px-4 py-2 text-right text-slate-300">{formatCount(topic.kept)}</td>
              <td className="px-4 py-2 text-right text-slate-400">{INGEST_TEXT.retention(topic.retentionHours)}</td>
              <td className="px-4 py-2 text-right text-slate-300">
                {topic.lag === null ? MISSING : formatCount(topic.lag)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
