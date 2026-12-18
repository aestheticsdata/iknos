"use client";

import { readApiError } from "@lib/api";
import { createTestSet } from "@lib/useTestSets";
import { cn } from "@lib/utils";
import { TRACES_TEXT } from "@text/traces";
import { useState } from "react";

import type { TestSetSummary } from "@lib/interfaces/testSetTypes";

/** The sets, newest first, each a button that opens it; and a name field to make one for the rail's service. */
export const SetList = ({ sets, service, openId, onOpen, onCreated }: SetListProps) => {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    if (service === null) return;
    setError(null);
    try {
      const set = await createTestSet(service, name.trim());
      setName("");
      onCreated(set.id);
    } catch (failure) {
      setError(readApiError(failure, TRACES_TEXT.addFailed));
    }
  };

  return (
    <section
      aria-label={TRACES_TEXT.setsTitle}
      className="flex min-w-0 flex-[1_1_16rem] flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900"
    >
      <ul className="ik-scroll flex max-h-[60dvh] flex-col overflow-y-auto">
        {sets.map((set) => (
          <li key={set.id}>
            <button
              type="button"
              aria-current={set.id === openId ? "true" : undefined}
              onClick={() => onOpen(set.id)}
              className={cn(
                "flex w-full flex-col items-start gap-0.5 border-b border-ink-800 px-4 py-2.5 text-left transition-colors duration-150 ease-out hover:bg-ink-850",
                set.id === openId && "border-l-2 border-l-cyan-400 bg-cyan-950",
              )}
              data-testid="test-set"
            >
              <span className="text-sm font-medium text-slate-100">{set.name}</span>
              <span className="font-mono text-micro text-slate-500">
                {set.service} · {TRACES_TEXT.setRuns(set.runs)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-1.5 px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <div className="flex gap-2">
          <input
            aria-label={TRACES_TEXT.newSetName}
            placeholder={TRACES_TEXT.newSetName}
            value={name}
            maxLength={128}
            disabled={service === null}
            onChange={(event) => setName(event.target.value)}
            className="h-8 min-w-0 flex-1 rounded-md border border-ink-800 bg-ink-950 px-2 text-sm text-slate-100 outline-none transition-[border-color] duration-150 ease-out focus:border-cyan-400 disabled:opacity-50"
            data-testid="new-set-name"
          />
          <button
            type="submit"
            disabled={service === null || name.trim() === ""}
            className="h-8 rounded-md bg-cyan-500 px-3 text-xs font-medium text-ink-950 transition-[background-color,opacity] duration-150 ease-out hover:bg-cyan-400 disabled:opacity-50"
          >
            {TRACES_TEXT.createSet}
          </button>
        </div>
        {service === null && <p className="text-micro text-slate-500">{TRACES_TEXT.createSetHint}</p>}
        {error !== null && <p className="text-micro text-red-400">{error}</p>}
      </form>
    </section>
  );
};

type SetListProps = {
  sets: TestSetSummary[];
  service: string | null;
  openId: number | null;
  onOpen: (id: number) => void;
  onCreated: (id: number) => void;
};
