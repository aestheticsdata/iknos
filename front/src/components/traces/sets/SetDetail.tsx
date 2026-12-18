"use client";

import { PolledState } from "@components/states/PolledState";
import { Button } from "@components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@components/ui/dialog";
import { readApiError } from "@lib/api";
import { downloadJson } from "@lib/setExport";
import { deleteTestSet, removeRunFromSet, useTestSet } from "@lib/useTestSets";
import { TRACES_TEXT } from "@text/traces";
import { useState } from "react";
import { SetRunRow } from "./SetRunRow";

/**
 * One set (IKN-95): its name, what a kept run is, the runs, and the two ways out — remove a run,
 * delete the set. There is deliberately no replay: the note says why.
 */
export const SetDetail = ({ setId, onDeleted }: SetDetailProps) => {
  const detail = useTestSet(setId);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (detail.data === null) {
    return (
      <section className="min-w-0 flex-[3_1_40rem] rounded-xl border border-ink-800 bg-ink-900">
        <PolledState polled={detail} />
      </section>
    );
  }
  const data = detail.data;
  const { set, runs } = data;

  const remove = async (runId: number) => {
    setError(null);
    try {
      await removeRunFromSet(setId, runId);
      detail.reload();
    } catch (failure) {
      setError(readApiError(failure, TRACES_TEXT.setFailed));
    }
  };

  const destroy = async () => {
    try {
      await deleteTestSet(setId);
      setConfirming(false);
      onDeleted();
    } catch (failure) {
      setError(readApiError(failure, TRACES_TEXT.setFailed));
    }
  };

  return (
    <section
      aria-label={set.name}
      className="flex min-w-0 flex-[3_1_40rem] flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900"
      data-testid="test-set-detail"
    >
      <header className="flex flex-wrap items-center gap-2.5 border-b border-ink-800 px-4 py-3">
        <h2 className="font-display text-base font-semibold text-slate-50">{set.name}</h2>
        <span className="font-mono text-xs text-slate-400">
          {set.service} · {TRACES_TEXT.setRuns(set.runs)}
        </span>
        <span className="flex-1" />
        <Button
          variant="outline"
          size="sm"
          className="border-ink-800 text-xs"
          onClick={() => downloadJson(data)}
          data-testid="export-set"
        >
          {TRACES_TEXT.exportJson}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="border-red-500/40 text-xs text-red-300 hover:bg-red-500/10"
          onClick={() => setConfirming(true)}
          data-testid="delete-set"
        >
          {TRACES_TEXT.deleteSet}
        </Button>
      </header>
      <div className="flex flex-col gap-1 border-b border-ink-800 bg-ink-950/40 px-4 py-3 text-xs text-slate-400">
        <p>{TRACES_TEXT.copiesNote}</p>
        <p>{TRACES_TEXT.noReplay}</p>
        {error !== null && <p className="text-red-400">{error}</p>}
      </div>
      {runs.length === 0 ? (
        <p className="px-4 py-6 text-xs text-slate-500">{TRACES_TEXT.setEmpty}</p>
      ) : (
        <ul className="flex flex-col">
          {runs.map((entry) => (
            <SetRunRow
              key={entry.id}
              entry={entry}
              onRemove={() => void remove(entry.id)}
            />
          ))}
        </ul>
      )}
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
      >
        <DialogContent
          className="border-ink-800 bg-ink-900"
          data-testid="delete-set-modal"
        >
          <DialogHeader>
            <DialogTitle>{TRACES_TEXT.deleteSet}</DialogTitle>
            <DialogDescription>{TRACES_TEXT.deleteSetConfirm(set.name, set.runs)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              className="border-ink-800"
              onClick={() => setConfirming(false)}
            >
              {TRACES_TEXT.cancel}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => void destroy()}
              data-testid="delete-set-confirm"
            >
              {TRACES_TEXT.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

type SetDetailProps = {
  setId: number;
  onDeleted: () => void;
};
