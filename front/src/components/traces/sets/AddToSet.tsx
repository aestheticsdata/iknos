"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@components/ui/dialog";
import { Input } from "@components/ui/input";
import { Label } from "@components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/select";
import { readApiError } from "@lib/api";
import { useModalOpen } from "@lib/commandState";
import { addRunToSet, createTestSet, useTestSets } from "@lib/useTestSets";
import { TRACES_TEXT } from "@text/traces";
import { useId, useState } from "react";

import type { AiRunSummary } from "@lib/interfaces/aiRunTypes";

/** The select's value for "a new set…". */
const NEW_SET = "new";

/**
 * "Add to test set" on the run detail (IKN-95): the design's primary button, and a dialog to pick
 * one of the service's sets or name a new one. Once added the button says where the run went.
 */
export const AddToSet = ({ run }: AddToSetProps) => {
  const sets = useTestSets(run.service);
  const [open, setOpen] = useState(false);
  const pickId = useId();
  const nameId = useId();
  const [choice, setChoice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedTo, setAddedTo] = useState<string | null>(null);
  // The status bar reads MODAL and the keymap stands down while this is up (IKN-22).
  useModalOpen(open);

  const available = sets.data?.sets ?? [];
  const picked = choice ?? (available[0] ? String(available[0].id) : NEW_SET);
  const creating = picked === NEW_SET;

  const submit = async () => {
    setBusy(true);
    setError(null);
    // Chosen outside the `try`, and `busy` cleared after it rather than in a `finally`: the React
    // Compiler cannot lower either a conditional inside a `try` or a `finally` clause.
    const target = () =>
      creating
        ? createTestSet(run.service, name.trim())
        : Promise.resolve(available.find((s) => String(s.id) === picked));
    try {
      const set = await target();
      if (set) {
        await addRunToSet(set.id, run.traceId);
        setAddedTo(set.name);
        setOpen(false);
        sets.reload();
      }
    } catch (failure) {
      setError(readApiError(failure, TRACES_TEXT.addFailed));
    }
    setBusy(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-7 rounded-control bg-cyan-500 px-3 text-dense font-semibold text-ink-950 transition-[filter] duration-150 ease-out hover:brightness-110"
        data-testid="add-to-set"
      >
        {addedTo === null ? `+ ${TRACES_TEXT.addToSet}` : `✓ ${TRACES_TEXT.addedToSet(addedTo)}`}
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) (() => setOpen(false))();
        }}
      >
        <DialogContent
          className="gap-0 border-ink-800 bg-ink-900 p-0 font-mono text-slate-100 sm:max-w-modal"
          data-testid="add-to-set-modal"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="flex-row items-baseline gap-2 border-b border-ink-800 px-4 py-3 pr-10">
            <span className="text-kicker tracking-kicker text-slate-500 uppercase">{TRACES_TEXT.addTag}</span>
            <DialogTitle className="font-sans text-sm font-medium text-slate-50">{TRACES_TEXT.addTitle}</DialogTitle>
          </DialogHeader>
          <div className="px-4 py-3 text-ui">
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor={pickId}
                  className="text-xs font-normal text-slate-400"
                >
                  {TRACES_TEXT.pickSet}
                </Label>
                <Select
                  value={picked}
                  onValueChange={setChoice}
                >
                  <SelectTrigger
                    id={pickId}
                    className="w-full border-ink-800 bg-ink-950 text-xs"
                    data-testid="add-to-set-pick"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-ink-800">
                    {available.map((set) => (
                      <SelectItem
                        key={set.id}
                        value={String(set.id)}
                      >
                        {set.name} · {TRACES_TEXT.setRuns(set.runs)}
                      </SelectItem>
                    ))}
                    <SelectItem value={NEW_SET}>{TRACES_TEXT.newSetOption}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {creating && (
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor={nameId}
                    className="text-xs font-normal text-slate-400"
                  >
                    {TRACES_TEXT.newSetName}
                  </Label>
                  <Input
                    id={nameId}
                    value={name}
                    maxLength={128}
                    required
                    onChange={(event) => setName(event.target.value)}
                    className="h-8 border-ink-800 bg-ink-950 text-xs"
                    data-testid="add-to-set-name"
                  />
                </div>
              )}
              {error !== null && <p className="text-row text-red-400">{error}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-7 rounded-control border border-ink-700 px-3 text-dense text-slate-400 transition-colors duration-150 ease-out hover:text-slate-100"
                >
                  {TRACES_TEXT.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy || (creating && name.trim() === "")}
                  className="h-7 rounded-control bg-cyan-500 px-3 text-dense font-semibold text-ink-950 transition-[filter,opacity] duration-150 ease-out hover:brightness-110 disabled:opacity-50"
                  data-testid="add-to-set-submit"
                >
                  {busy ? TRACES_TEXT.adding : TRACES_TEXT.add}
                </button>
              </div>
            </form>
          </div>
          <DialogFooter className="flex-row items-center gap-3 border-t border-ink-800 px-4 py-3">
            <DialogDescription className="text-micro text-slate-500">{TRACES_TEXT.addHint}</DialogDescription>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

type AddToSetProps = {
  run: AiRunSummary;
};
