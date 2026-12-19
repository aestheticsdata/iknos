"use client";

import { Sparkline } from "@components/charts/kit/Sparkline";
import { LEVEL_CHIP } from "@components/hosts/hostInk";
import { useTimeRange } from "@lib/chassisState";
import { formatHostPct, formatLoad } from "@lib/hostFormat";
import { HOST_LEVEL } from "@lib/interfaces/hostTypes";
import { formatAgo } from "@lib/issueFormat";
import { MISSING } from "@lib/missing";
import { useHostNow, useHostSeries } from "@lib/useHost";
import { cn } from "@lib/utils";
import { HOST_TEXT } from "@text/host";
import { DiskBar } from "./DiskBar";

import type { HostCardProps } from "@components/hosts/interfaces/hostsScreenTypes";
import type { SignalPoint } from "@lib/serviceTypes";

const values = (points: SignalPoint[] | undefined) => (points ?? []).map((point) => point.v);

/**
 * One host (IKN-141): name, health and when it was last read; CPU, memory and load as area
 * sparklines over the top-bar period with the current figure; the disk as a bar against the
 * `disk_space` lines. Two KPI columns under 768 px.
 */
export const HostCard = ({ host }: HostCardProps) => {
  const [range] = useTimeRange();
  const now = useHostNow(host).data;
  const series = useHostSeries(range, true, host).data;
  const reading = now?.reading ?? null;
  const level = now?.level ?? HOST_LEVEL.unknown;

  return (
    <article
      className="flex flex-col gap-4 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="host-card"
      data-host={host}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-base font-semibold text-slate-50">{host}</h2>
        <span className={cn("rounded-md border px-1.5 py-0.5 font-mono text-micro uppercase", LEVEL_CHIP[level])}>
          {HOST_TEXT.levelWord[level]}
        </span>
        {reading !== null && (
          <span className="ml-auto font-mono text-micro text-slate-500">
            {HOST_TEXT.sampledAt(formatAgo(reading.sampledAt, Date.now()))} · {HOST_TEXT.cores(reading.cores)}
          </span>
        )}
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Metric
          label={HOST_TEXT.cardCpu}
          value={reading === null ? MISSING : `${formatHostPct(reading.cpuPct)} %`}
          points={values(series?.cpu)}
          color="var(--color-cyan-400)"
        />
        <Metric
          label={HOST_TEXT.cardMemory}
          value={reading === null ? MISSING : `${formatHostPct(reading.memory.pct)} %`}
          points={values(series?.memory)}
          color="var(--color-violet-400)"
        />
        <Metric
          label={HOST_TEXT.cardLoad}
          value={
            reading === null
              ? MISSING
              : `${formatLoad(reading.load1)} · ${formatLoad(reading.load5)} · ${formatLoad(reading.load15)}`
          }
          points={values(series?.load)}
          color="var(--color-amber-400)"
        />
      </div>

      {reading !== null && now !== null && (
        <DiskBar
          gauge={reading.disk}
          thresholds={now.thresholds}
        />
      )}
    </article>
  );
};

const Metric = ({ label, value, points, color }: MetricProps) => (
  <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-ink-800 bg-ink-950 p-3">
    <span className="text-xs text-slate-400">{label}</span>
    <span className="truncate font-mono text-sm text-slate-50 tabular-nums">{value}</span>
    <Sparkline
      values={points}
      color={color}
      area
      className="h-10 w-full"
    />
  </div>
);

type MetricProps = {
  label: string;
  value: string;
  points: (number | null)[];
  color: string;
};
