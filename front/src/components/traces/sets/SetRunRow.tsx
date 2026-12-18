"use client";

import { Badge } from "@components/ui/badge";
import { runName, shortModel } from "@lib/aiRunFormat";
import { runPath } from "@lib/routes";
import { joinedMessages, messagesOf } from "@lib/runInsights";
import { numberedCalls } from "@lib/testSetFormat";
import { TONE, TONE_BADGE, TONE_CHIP } from "@lib/toneInk";
import { runStartLabel } from "@lib/traceFormat";
import { cn } from "@lib/utils";
import { useZone } from "@lib/zoneState";
import { TRACES_TEXT } from "@text/traces";
import Link from "next/link";
import { useState } from "react";
import { ChecksBadge, ReviewBadge } from "../badges/RunBadges";
import { MessageBlock } from "../detail/inspector/MessageBlock";

import type { TestSetRun } from "@lib/interfaces/testSetTypes";

/**
 * One kept run: what it was when it was added — its verdicts, prompts and model — and, opened, each
 * model call's input and reference output as they were copied. The run's own page may be gone by
 * now (the spans expire); the link stays, and the page says so.
 */
export const SetRunRow = ({ entry, onRemove }: SetRunRowProps) => {
  const { tz } = useZone();
  const [open, setOpen] = useState(false);
  const { run } = entry;

  return (
    <li
      className="border-b border-ink-800 last:border-0"
      data-testid="set-run"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2 text-xs">
        <Link
          href={runPath(entry.traceId)}
          className="font-medium text-slate-100 underline-offset-2 transition-colors duration-150 ease-out hover:text-cyan-300 hover:underline"
        >
          {runName(entry.traceId)}
        </Link>
        <span className="text-slate-500">
          {TRACES_TEXT.colAdded} {runStartLabel(Date.parse(entry.addedAt) * 1000, tz)}
        </span>
        <span className="text-slate-400">
          {[run.prompts.join(" "), run.model === null ? null : shortModel(run.model)].filter(Boolean).join(" · ")}
        </span>
        <ChecksBadge run={run} />
        <ReviewBadge review={run.review} />
        <Badge
          variant="outline"
          className={cn(TONE_BADGE, TONE_CHIP[entry.hasInputs ? TONE.info : TONE.neutral])}
        >
          {TRACES_TEXT.colInputs} {entry.hasInputs ? TRACES_TEXT.inputsKept : TRACES_TEXT.inputsMissing}
        </Badge>
        <span className="flex-1" />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-xs text-slate-400 underline-offset-2 transition-colors duration-150 ease-out hover:text-slate-100 hover:underline"
        >
          {open ? TRACES_TEXT.hideCalls : `${TRACES_TEXT.showCalls} (${entry.calls.length})`}
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs text-red-400 underline-offset-2 transition-[filter] duration-150 ease-out hover:underline hover:brightness-110"
          data-testid="remove-set-run"
        >
          {TRACES_TEXT.removeRun}
        </button>
      </div>
      {open && (
        <ol className="flex flex-col gap-3 bg-ink-950/40 px-3.5 py-3">
          {numberedCalls(entry.calls).map((call) => (
            <li
              key={call.position}
              className="flex flex-col gap-2"
            >
              <span className="text-kicker tracking-kicker text-slate-500 uppercase">
                {TRACES_TEXT.callHead(
                  call.step,
                  call.promptVersion,
                  call.model === null ? null : shortModel(call.model),
                )}
              </span>
              {call.input === null ? (
                <span className="text-xs text-slate-500">{TRACES_TEXT.noCallContent}</span>
              ) : (
                <div className="grid gap-2.5 lg:grid-cols-2">
                  <MessageBlock
                    title={TRACES_TEXT.input}
                    tokens={null}
                    messages={joinedMessages(call.system, call.input)}
                  />
                  <MessageBlock
                    title={TRACES_TEXT.referenceOutput}
                    tokens={null}
                    messages={messagesOf(call.output)}
                  />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
};

type SetRunRowProps = {
  entry: TestSetRun;
  onRemove: () => void;
};
