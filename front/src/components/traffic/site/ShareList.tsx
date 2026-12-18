import { HBarList } from "@components/charts/kit/HBarList";
import { formatShare } from "@lib/trafficFormat";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { ShareRow } from "@lib/interfaces/trafficTypes";

/** How many names a share list shows: the head of the distribution, not its tail. */
const SHOWN = 6;

/** A short list of names with their share of visitor-days — browsers, systems, devices. */
export const ShareList = ({ title, rows }: ShareListProps) => {
  const total = rows.reduce((sum, row) => sum + row.visitorDays, 0);

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h4 className="text-kicker tracking-kicker text-slate-500 uppercase">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-row text-slate-500">{TRAFFIC_TEXT.emptyTable}</p>
      ) : (
        <HBarList
          items={rows.slice(0, SHOWN).map((row) => ({
            label: row.name,
            value: total > 0 ? row.visitorDays / total : 0,
          }))}
          formatValue={(share) => formatShare(Number(share))}
          className="gap-2"
        />
      )}
    </section>
  );
};

type ShareListProps = {
  title: string;
  rows: ShareRow[];
};
