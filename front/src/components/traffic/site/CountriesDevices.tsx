import { HBarList } from "@components/charts/kit/HBarList";
import { formatCount } from "@lib/format";
import { TRAFFIC_TEXT } from "@text/traffic";

import type { CountriesDevicesProps } from "@components/traffic/interfaces/trafficViewTypes";

const COUNTRIES = 6;
const DEVICE_INK = ["bg-cyan-500", "bg-pink-500", "bg-blue-500", "bg-lime-500", "bg-slate-500"];

/**
 * Where visitors were and what they read on (IKN-130): the top countries as bars, then the device
 * split as one segmented bar with its legend.
 */
export const CountriesDevices = ({ traffic }: CountriesDevicesProps) => {
  const devices = traffic.devices;
  const total = devices.reduce((sum, row) => sum + row.visitorDays, 0);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-ink-800 bg-ink-900 p-4">
      <header className="flex flex-col gap-0.5">
        <h2 className="font-display text-sm font-semibold text-slate-100">{TRAFFIC_TEXT.countriesDevices}</h2>
        <span className="text-xs text-slate-500">{TRAFFIC_TEXT.countriesHint}</span>
      </header>
      <HBarList
        items={traffic.countries.slice(0, COUNTRIES).map((row) => ({ label: row.name, value: row.visitorDays }))}
        formatValue={(value) => formatCount(Number(value))}
      />
      {total > 0 ? (
        <div className="flex flex-col gap-2">
          <div
            className="flex h-2 overflow-hidden rounded-full bg-ink-850"
            aria-hidden="true"
          >
            {devices.map((row, i) => (
              <span
                key={row.name}
                className={`h-full transition-[width] duration-500 ease-data motion-safe:animate-draw-x ${DEVICE_INK[i % DEVICE_INK.length]}`}
                style={{ width: `${(row.visitorDays / total) * 100}%` }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
            {devices.map((row, i) => (
              <li
                key={row.name}
                className="flex items-center gap-1.5"
              >
                <span className={`size-2 rounded-full ${DEVICE_INK[i % DEVICE_INK.length]}`} />
                {row.name}
                <span className="font-mono text-slate-200 tabular-nums">
                  {Math.round((row.visitorDays / total) * 100)} %
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
};
