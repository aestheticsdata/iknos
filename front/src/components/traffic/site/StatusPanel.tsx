import { DataTable } from "@components/table/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { Column } from "@components/table/interfaces/dataTableTypes";
import type { SiteTraffic, StatusRow } from "@lib/interfaces/trafficTypes";

/** Responses by class, people against automated clients, and the most frequent exact codes. */
export const StatusPanel = ({ traffic }: StatusPanelProps) => {
  const columns: Column<StatusRow>[] = [
    { key: "class", header: TRAFFIC_TEXT.colClass, render: (row) => row.class },
    { key: "people", header: TRAFFIC_TEXT.colPeople, numeric: true, render: (row) => formatCount(row.human) },
    {
      key: "automated",
      header: TRAFFIC_TEXT.colAutomated,
      numeric: true,
      render: (row) => formatCount(row.automated),
    },
  ];

  return (
    <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
      <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm font-medium text-slate-200">{TRAFFIC_TEXT.status}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 flex flex-col">
        <DataTable
          columns={columns}
          rows={traffic.status}
          rowKey={(row) => row.class}
          testId="traffic-status"
        />
        {traffic.topCodes.length > 0 && (
          <p className="flex flex-wrap gap-x-3 border-t border-ink-800 px-2 py-1.5 text-row text-slate-400 tabular-nums">
            {traffic.topCodes.map((code) => (
              <span key={code.code}>
                <span className="text-slate-100">{code.code}</span> {formatCount(code.requests)}
              </span>
            ))}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

type StatusPanelProps = {
  traffic: SiteTraffic;
};
