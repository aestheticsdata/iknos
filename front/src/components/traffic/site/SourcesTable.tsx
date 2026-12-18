import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";
import { RouteLink } from "./RouteLink";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { SourceRow } from "@lib/interfaces/trafficTypes";
import type { SiteScope } from "../interfaces/trafficViewTypes";

/** Where visitors came from, and where each source sent them. */
export const SourcesTable = ({ scope, rows }: SourcesTableProps) => {
  const columns: Column<SourceRow>[] = [
    {
      key: "source",
      header: TRAFFIC_TEXT.colSource,
      render: (row) => <span title={row.host ?? undefined}>{row.name}</span>,
    },
    { key: "visitors", header: TRAFFIC_TEXT.colVisitors, numeric: true, render: (row) => formatCount(row.visitorDays) },
    { key: "views", header: TRAFFIC_TEXT.colViews, numeric: true, render: (row) => formatCount(row.pageViews) },
    {
      key: "landings",
      header: TRAFFIC_TEXT.colLandings,
      render: (row) => (
        <span className="flex flex-col">
          {row.landings.map((route) => (
            <RouteLink
              key={route}
              scope={scope}
              route={route}
            />
          ))}
        </span>
      ),
    },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.sources}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.name}
          empty={TRAFFIC_TEXT.emptyTable}
          testId="traffic-sources"
        />
      </CardContent>
    </Card>
  );
};

type SourcesTableProps = {
  scope: SiteScope;
  rows: SourceRow[];
};
