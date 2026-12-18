import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { TRAFFIC_TEXT } from "@text/traffic";
import { ShareList } from "./ShareList";

import type { SiteTraffic } from "@lib/interfaces/trafficTypes";

/** What visitors read the site with: browsers, systems, and phone or desktop. */
export const SetupPanel = ({ traffic }: SetupPanelProps) => (
  <Card className="gap-0 rounded-xl border-ink-800 bg-ink-900 py-0 shadow-none">
    <CardHeader className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 [.border-b]:pb-3">
      <CardTitle className="text-sm font-medium text-slate-200">{`${TRAFFIC_TEXT.browsers} · ${TRAFFIC_TEXT.systems} · ${TRAFFIC_TEXT.devices}`}</CardTitle>
    </CardHeader>
    <CardContent className="p-3">
      <div className="flex flex-col gap-3">
        <ShareList
          title={TRAFFIC_TEXT.browsers}
          rows={traffic.browsers}
        />
        <ShareList
          title={TRAFFIC_TEXT.systems}
          rows={traffic.systems}
        />
        <ShareList
          title={TRAFFIC_TEXT.devices}
          rows={traffic.devices}
        />
      </div>
    </CardContent>
  </Card>
);

type SetupPanelProps = {
  traffic: SiteTraffic;
};
