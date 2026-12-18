import { ShareMeter } from "@components/charts/ShareMeter";
import { METRIC } from "@lib/charts/metricTokens";
import { formatShare } from "@lib/trafficFormat";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { ShareRow } from "@lib/interfaces/trafficTypes";

/** A short list of names with their share of visitor-days — browsers, systems, devices. */
export const ShareList = ({ title, rows }: ShareListProps) => {
  const total = rows.reduce((sum, row) => sum + row.visitorDays, 0);

  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h4 className="text-kicker tracking-kicker text-slate-500 uppercase">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-row text-slate-500">{TRAFFIC_TEXT.emptyTable}</p>
      ) : (
        rows.slice(0, 6).map((row) => (
          <div
            key={row.name}
            className="flex items-center gap-2 text-row text-slate-100"
          >
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
            <ShareMeter
              share={total > 0 ? row.visitorDays / total : 0}
              metric={METRIC.visitors}
            />
            <span className="w-8 flex-none text-right text-slate-400 tabular-nums">
              {formatShare(total > 0 ? row.visitorDays / total : null)}
            </span>
          </div>
        ))
      )}
    </section>
  );
};

type ShareListProps = {
  title: string;
  rows: ShareRow[];
};
