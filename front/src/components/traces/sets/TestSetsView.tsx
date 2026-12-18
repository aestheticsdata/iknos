"use client";

import { PolledState } from "@components/states/PolledState";
import { useOpenSet } from "@lib/aiRunsState";
import { useSelectedService } from "@lib/chassisState";
import { useTestSets } from "@lib/useTestSets";
import { TRACES_TEXT } from "@text/traces";
import { SetDetail } from "./SetDetail";
import { SetList } from "./SetList";

/**
 * Test sets (IKN-95) — no design artboard of its own, so it is built from the run detail's and the
 * versions screen's language: the sets on the left, the open set's kept runs on the right.
 *
 * Scoped by the rail like every view; on `all` it lists every service's sets. A set is made from a
 * run's page ("add to test set"), or here for the rail's service.
 */
export const TestSetsView = () => {
  const [service] = useSelectedService();
  const [view, setView] = useOpenSet();
  const sets = useTestSets(service);
  const list = sets.data?.sets ?? [];
  const open = list.find((set) => set.id === view.set) ?? list[0] ?? null;

  return (
    <div
      className="ik-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-ink-950 p-4"
      data-testid="test-sets-view"
    >
      <header className="flex flex-none flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold text-slate-50">{TRACES_TEXT.setsTitle}</h1>
        <p className="text-xs text-slate-400">{TRACES_TEXT.setsScope(service)}</p>
      </header>

      {sets.data === null ? (
        <section className="rounded-xl border border-ink-800 bg-ink-900">
          <PolledState polled={sets} />
        </section>
      ) : (
        <div className="flex min-h-0 flex-wrap items-start gap-4">
          <SetList
            sets={list}
            service={service}
            openId={open?.id ?? null}
            onOpen={(id) => void setView({ set: id })}
            onCreated={(id) => {
              sets.reload();
              void setView({ set: id });
            }}
          />
          {open === null ? (
            <p className="min-w-0 flex-[3_1_40rem] rounded-xl border border-ink-800 bg-ink-900 px-6 py-8 text-center text-xs text-slate-400">
              {TRACES_TEXT.noSets}
            </p>
          ) : (
            <SetDetail
              key={open.id}
              setId={open.id}
              onDeleted={() => {
                sets.reload();
                void setView({ set: null });
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
