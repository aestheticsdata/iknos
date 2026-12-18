"use client";

import { PolledState } from "@components/states/PolledState";
import { useSelectedHosts } from "@lib/chassisState";
import { hostInScope } from "@lib/hostScope";
import { useCollectorStorage } from "@lib/useCollector";
import { useHostList } from "@lib/useHost";
import { HOST_TEXT } from "@text/host";
import { HostCard } from "./HostCard";
import { StoragePanel } from "./StoragePanel";

/**
 * Hosts (IKN-141, ANSWERS §3): one card per host the collector reads, narrowed by the host
 * selector, then Iknos's own storage — the gauges and the storage panel that used to sit in the
 * chassis. From `xl` the page fits the screen and only the storage list scrolls; below it the
 * cards stack and the page scrolls.
 */
export const HostsView = () => {
  const list = useHostList();
  const [selected] = useSelectedHosts();
  const { storage } = useCollectorStorage(true);
  const hosts = (list.data?.hosts ?? []).filter((host) => hostInScope(selected, host));

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4 xl:overflow-hidden"
      data-testid="hosts-view"
    >
      <h1 className="flex-none font-display text-2xl font-semibold text-slate-50">{HOST_TEXT.screenTitle}</h1>

      {list.data === null ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={list} />
        </section>
      ) : hosts.length === 0 ? (
        <p className="rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
          {HOST_TEXT.noHosts}
        </p>
      ) : (
        <div className="grid flex-none gap-4 xl:grid-cols-2">
          {hosts.map((host) => (
            <HostCard
              key={host}
              host={host}
            />
          ))}
        </div>
      )}

      {storage !== null && (
        <section
          id="storage"
          className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-4 xl:min-h-0 xl:flex-1"
        >
          <h2 className="flex-none text-sm font-medium text-slate-200">{HOST_TEXT.storageTitle}</h2>
          <StoragePanel storage={storage} />
        </section>
      )}
    </div>
  );
};
