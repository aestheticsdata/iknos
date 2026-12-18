"use client";

import { SEVERITY_INK, severityOf } from "@components/alerts/severityInk";
import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { useAlertTimeline } from "@lib/useAlertScreen";
import { fullInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { ALERTS_TEXT } from "@text/alerts";

const DAY_MS = 24 * 60 * 60_000;

/**
 * Firing timeline · 7 days (IKN-134, `06-alerts.png`): one row per service, one bar per firing
 * period in its severity's ink, a period still firing runs to "now". Day ticks underneath. Under
 * 768 px the track keeps its width and the card scrolls sideways.
 */
export const FiringTimeline = () => {
  const timeline = useAlertTimeline();
  const { tz } = useZone();
  const data = timeline.data;

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4"
      data-testid="alerts-timeline"
    >
      <h2 className="text-sm font-medium text-slate-200">{ALERTS_TEXT.timelineTitle}</h2>
      {data === null ? (
        timeline.error ? (
          <p className="text-xs text-slate-500">{timeline.error}</p>
        ) : (
          <ChartSkeleton className="h-24" />
        )
      ) : data.rows.length === 0 ? (
        <p className="text-xs text-slate-500">{ALERTS_TEXT.timelineEmpty}</p>
      ) : (
        <div className="ik-scroll-x overflow-x-auto">
          <div className="flex min-w-2xl flex-col gap-1.5">
            {data.rows.map((row) => (
              <div
                key={row.service}
                className="grid grid-cols-timeline items-center gap-3"
              >
                <span className="truncate font-mono text-xs text-slate-400">{row.service}</span>
                <Track
                  from={Date.parse(data.from)}
                  to={Date.parse(data.to)}
                >
                  {row.periods.map((period) => {
                    const start = Date.parse(period.from);
                    const end = period.to === null ? Date.parse(data.to) : Date.parse(period.to);
                    const span = Date.parse(data.to) - Date.parse(data.from);
                    return (
                      <span
                        key={`${period.alertId}-${period.from}`}
                        className="absolute inset-y-0.5 min-w-0.5 rounded-xs transition-[left,width] duration-500 ease-data motion-safe:animate-draw-x"
                        style={{
                          left: `${((start - Date.parse(data.from)) / span) * 100}%`,
                          width: `${((end - start) / span) * 100}%`,
                          backgroundColor: SEVERITY_INK[severityOf(period.severity)],
                        }}
                        title={`${period.title} · ${fullInstant(period.from, tz)} → ${
                          period.to === null ? ALERTS_TEXT.timelineNow : fullInstant(period.to, tz)
                        }`}
                      />
                    );
                  })}
                </Track>
              </div>
            ))}
            <DayTicks
              from={Date.parse(data.from)}
              to={Date.parse(data.to)}
            />
          </div>
        </div>
      )}
    </section>
  );
};

const Track = ({ children }: TrackProps) => <div className="relative h-4 rounded-sm bg-ink-850">{children}</div>;

/** Midnight ticks in the reader's zone, labelled with the weekday. */
const DayTicks = ({ from, to }: TrackProps) => {
  const { tz } = useZone();
  const ticks: number[] = [];
  for (let at = Math.ceil(from / DAY_MS) * DAY_MS; at < to; at += DAY_MS) ticks.push(at);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: tz });

  return (
    <div className="grid grid-cols-timeline gap-3">
      <span />
      <div className="relative h-4 text-micro text-slate-500">
        {ticks.map((at) => (
          <span
            key={at}
            className="absolute -translate-x-1/2"
            style={{ left: `${((at - from) / (to - from)) * 100}%` }}
          >
            {weekday.format(at)}
          </span>
        ))}
      </div>
    </div>
  );
};

type TrackProps = {
  from: number;
  to: number;
  children?: React.ReactNode;
};
