import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";
import { RouteLink } from "./RouteLink";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { SiteScope } from "../interfaces/trafficViewTypes";

/** Top pages (views and visitors) or entry pages (visitors only) — the same table, two questions. */
export const PagesTable = ({ title, scope, rows, more }: PagesTableProps) => {
  const columns: Column<PageLike>[] = [
    {
      key: "route",
      header: TRAFFIC_TEXT.colPage,
      render: (row) => (
        <RouteLink
          scope={scope}
          route={row.route}
        />
      ),
    },
    ...(rows.some((row) => row.pageViews !== undefined)
      ? [
          {
            key: "views",
            header: TRAFFIC_TEXT.colViews,
            numeric: true,
            render: (row: PageLike) => formatCount(row.pageViews ?? 0),
          },
        ]
      : []),
    { key: "visitors", header: TRAFFIC_TEXT.colVisitors, numeric: true, render: (row) => formatCount(row.visitorDays) },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.route}
          empty={TRAFFIC_TEXT.emptyTable}
          testId={`traffic-${title.replace(/\s+/g, "-")}`}
        />
        {more > 0 && <p className="px-2 py-1 text-row text-slate-500">{TRAFFIC_TEXT.morePages(more)}</p>}
      </CardContent>
    </Card>
  );
};

type PageLike = { route: string; visitorDays: number; pageViews?: number };

type PagesTableProps = {
  title: string;
  scope: SiteScope;
  rows: PageLike[];
  more: number;
};
