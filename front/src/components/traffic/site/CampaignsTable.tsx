import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { ABSENT } from "@lib/serviceFormat";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { CampaignRow } from "@lib/interfaces/trafficTypes";

/** Links that carried `utm_` tags. Shown only when one did. */
export const CampaignsTable = ({ rows }: CampaignsTableProps) => {
  const columns: Column<CampaignRow>[] = [
    { key: "source", header: TRAFFIC_TEXT.colSource, render: (row) => row.source },
    { key: "medium", header: TRAFFIC_TEXT.colMedium, render: (row) => row.medium ?? ABSENT },
    { key: "campaign", header: TRAFFIC_TEXT.colCampaign, render: (row) => row.campaign ?? ABSENT },
    { key: "visitors", header: TRAFFIC_TEXT.colVisitors, numeric: true, render: (row) => formatCount(row.visitorDays) },
    { key: "views", header: TRAFFIC_TEXT.colViews, numeric: true, render: (row) => formatCount(row.pageViews) },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.campaigns}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => `${row.source} ${row.medium} ${row.campaign}`}
          testId="traffic-campaigns"
        />
      </CardContent>
    </Card>
  );
};

type CampaignsTableProps = {
  rows: CampaignRow[];
};
