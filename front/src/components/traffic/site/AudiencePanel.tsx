import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { formatAgo } from "@lib/issueFormat";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { BotRow, SiteTraffic } from "@lib/interfaces/trafficTypes";

/** The named bots, link previews first, and the scanners as one line of counts — never addresses. */
export const AudiencePanel = ({ traffic }: AudiencePanelProps) => {
  const columns: Column<BotRow>[] = [
    {
      key: "name",
      header: TRAFFIC_TEXT.colName,
      render: (row) => (
        <span className="flex items-center gap-1.5">
          {row.name}
          {row.preview && (
            <span className="text-kicker tracking-kicker text-cyan-400 uppercase">{TRAFFIC_TEXT.previewTag}</span>
          )}
        </span>
      ),
    },
    { key: "requests", header: TRAFFIC_TEXT.colRequests, numeric: true, render: (row) => formatCount(row.requests) },
    { key: "seen", header: TRAFFIC_TEXT.colLastSeen, numeric: true, render: (row) => formatAgo(row.lastSeen) },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.bots}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={traffic.bots}
          rowKey={(row) => row.name}
          empty={TRAFFIC_TEXT.emptyTable}
          testId="traffic-bots"
        />
        {traffic.scanners.requests > 0 && (
          <p className="border-t border-ink-800 px-2 py-1.5 text-row text-slate-400">
            {TRAFFIC_TEXT.scanners(formatCount(traffic.scanners.requests), formatCount(traffic.scanners.addresses))}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

type AudiencePanelProps = {
  traffic: SiteTraffic;
};
