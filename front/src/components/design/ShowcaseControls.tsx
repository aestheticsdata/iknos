"use client";

import { Badge } from "@components/ui/badge";
import { Button } from "@components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card";
import { Input } from "@components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@components/ui/toggle-group";
import { CircleAlert, Radio, TriangleAlert } from "lucide-react";

/** The top-bar periods, as the toggle shows them. */
const PERIODS = ["15m", "1h", "24h", "7d", "14d"] as const;

/** Theme D controls (IKN-127): buttons, chips, a KPI card, tabs, the period toggle, an input. */
export const ShowcaseControls = () => (
  <div className="grid gap-4 lg:grid-cols-2">
    <Card className="gap-4 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">Buttons and chips</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-5">
        <div className="flex flex-wrap gap-2">
          <Button>Open trace waterfall</Button>
          <Button variant="outline">Surrounding logs</Button>
          <Button variant="secondary">Acknowledge</Button>
          <Button variant="ghost">Cancel</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-red-500/25 bg-red-500/15 text-red-400">
            <CircleAlert aria-hidden="true" /> error
          </Badge>
          <Badge className="border-amber-500/25 bg-amber-500/15 text-amber-300">
            <TriangleAlert aria-hidden="true" /> warn
          </Badge>
          <Badge className="border-emerald-500/25 bg-emerald-950 text-emerald-300">passed</Badge>
          <Badge
            variant="secondary"
            className="font-mono"
          >
            ks-b
          </Badge>
          <Button
            size="sm"
            variant="outline"
            className="border-cyan-900 bg-cyan-950 text-cyan-400"
          >
            <Radio aria-hidden="true" /> LIVE
          </Button>
        </div>
        <Input
          placeholder="Filter services…"
          className="max-w-xs bg-ink-900"
        />
      </CardContent>
    </Card>

    <Card className="gap-4 py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-sm">KPI, tabs, period</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-5">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-slate-400">Latency p95</span>
          <span className="font-display text-3xl font-semibold text-slate-200 tabular-nums">
            62 <span className="text-sm text-slate-400">ms</span>
          </span>
          <span className="font-mono text-xs text-slate-400">p50 12 ms · p99 210 ms</span>
        </div>
        <Tabs defaultValue="unresolved">
          <TabsList>
            <TabsTrigger value="unresolved">Unresolved 109</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
            <TabsTrigger value="ignored">Ignored</TabsTrigger>
          </TabsList>
        </Tabs>
        <ToggleGroup
          type="single"
          defaultValue="7d"
          variant="outline"
          size="sm"
        >
          {PERIODS.map((period) => (
            <ToggleGroupItem
              key={period}
              value={period}
              className="font-mono"
            >
              {period}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
    </Card>
  </div>
);
