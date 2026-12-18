import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";
import { RouteLink } from "./RouteLink";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { BrokenLink } from "@lib/interfaces/trafficTypes";
import type { SiteScope } from "../interfaces/trafficViewTypes";

/** The 404s people hit, and who sent them there — scanners' probes are not in it. */
export const BrokenLinks = ({ scope, rows }: BrokenLinksProps) => {
  const columns: Column<BrokenLink>[] = [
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
    { key: "from", header: TRAFFIC_TEXT.colFrom, render: (row) => row.source },
    { key: "hits", header: TRAFFIC_TEXT.colHits, numeric: true, render: (row) => formatCount(row.hits) },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.brokenLinks}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => `${row.route} ${row.source}`}
          empty={TRAFFIC_TEXT.emptyTable}
          testId="traffic-broken-links"
        />
      </CardContent>
    </Card>
  );
};

type BrokenLinksProps = {
  scope: SiteScope;
  rows: BrokenLink[];
};
