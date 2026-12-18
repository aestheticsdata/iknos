"use client";

import { KpiCard } from "@components/kpi/KpiCard";
import { Button } from "@components/ui/button";
import { runName, shortModel } from "@lib/aiRunFormat";
import { formatCount } from "@lib/format";
import { RUN_STATE } from "@lib/interfaces/aiRunTypes";
import { MISSING } from "@lib/missing";
import { modelTimeUs } from "@lib/runTime";
import { formatMicros } from "@lib/spanTimeline";
import { runStartLabel } from "@lib/traceFormat";
import { useZone } from "@lib/zoneState";
import { TRACES_TEXT } from "@text/traces";
import { useState } from "react";
import { ChecksBadge, ReviewBadge, TelemetryBadge } from "../badges/RunBadges";
import { AddToSet } from "../sets/AddToSet";

import type { AiRunSummary } from "@lib/interfaces/aiRunTypes";
import type { SpanRow } from "@lib/interfaces/traceSpanTypes";

/** How long "copied" stays on the button. */
const COPIED_MS = 1500;

/**
 * The run's summary (IKN-92): its name and three verdicts, the copy action, then the numbers a
 * reader checks first — duration, tokens, structure, what ran it and when.
 */
export const RunHeader = ({ run, spans }: RunHeaderProps) => {
  const { tz } = useZone();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(run.traceId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_MS);
    });
  };

  const modelUs = modelTimeUs(spans);
  const share = run.durationUs > 0 ? Math.round((modelUs / run.durationUs) * 100) : null;

  return (
    <section
      aria-label={runName(run.traceId)}
      className="flex flex-none flex-col gap-4"
      data-testid="run-header"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="font-display text-xl font-semibold text-slate-50">
          {runName(run.traceId)} <span className="font-mono text-sm font-normal text-slate-400">· {run.service}</span>
        </h1>
        <ChecksBadge run={run} />
        <ReviewBadge review={run.review} />
        <TelemetryBadge telemetry={run.telemetry} />
        <span className="flex-1" />
        <Button
          variant="outline"
          size="sm"
          onClick={copy}
          className="border-ink-800"
          data-testid="copy-trace-id"
        >
          {copied ? TRACES_TEXT.copied : TRACES_TEXT.copyTraceId}
        </Button>
        <AddToSet run={run} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          label={TRACES_TEXT.sumDuration}
          value={run.state === RUN_STATE.running ? TRACES_TEXT.running : formatMicros(run.durationUs)}
        />
        <KpiCard
          label={TRACES_TEXT.sumModelTime}
          value={modelUs > 0 ? formatMicros(modelUs) : MISSING}
          detail={share !== null && modelUs > 0 ? TRACES_TEXT.ofTotal(share) : undefined}
        />
        <KpiCard
          label={TRACES_TEXT.sumTokens}
          value={formatCount(run.inputTokens + run.outputTokens)}
          detail={TRACES_TEXT.sumTokensSplit(formatCount(run.inputTokens), formatCount(run.outputTokens))}
        />
        <KpiCard
          label={TRACES_TEXT.sumStructure}
          value={TRACES_TEXT.structure(run.steps, run.spanCount)}
        />
        <KpiCard
          label={TRACES_TEXT.sumModel}
          value={run.model === null ? MISSING : shortModel(run.model)}
          detail={TRACES_TEXT.pipelineVersion(run.pipeline, run.pipelineVersion)}
        />
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>
          {TRACES_TEXT.sumStarted} <span className="text-slate-300">{runStartLabel(run.startUs, tz)}</span>
        </span>
        <span>
          {TRACES_TEXT.sumPrompts} <span className="text-slate-300">{run.prompts.join(" · ") || MISSING}</span>
        </span>
        <span>
          {TRACES_TEXT.sumTelemetry}{" "}
          <span className="text-slate-300">
            {run.contentUntilUs === null
              ? TRACES_TEXT.telemetryLong[run.telemetry]
              : TRACES_TEXT.telemetryUntil(runStartLabel(run.contentUntilUs, tz))}
          </span>
        </span>
      </p>
    </section>
  );
};

type RunHeaderProps = {
  run: AiRunSummary;
  spans: SpanRow[];
};
