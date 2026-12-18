"use client";

import { ChartSkeleton } from "@components/states/ChartSkeleton";
import { EmptyState } from "@components/states/EmptyState";
import { ErrorState } from "@components/states/ErrorState";
import { EMPTY } from "@components/states/interfaces/stateTypes";
import { MissingValue } from "@components/states/MissingValue";
import { PanelSkeleton } from "@components/states/PanelSkeleton";
import { TableSkeleton } from "@components/states/TableSkeleton";
import { Button } from "@components/ui/button";
import { Card } from "@components/ui/card";

/** Theme D's loading, empty and error states (IKN-127), as `15-states-empty-loading-error.png` draws them. */
export const ShowcaseStates = () => (
  <div className="grid gap-4 lg:grid-cols-3">
    <Card className="py-2">
      <TableSkeleton />
    </Card>
    <Card className="py-0">
      <ChartSkeleton />
    </Card>
    <Card className="py-0">
      <PanelSkeleton />
    </Card>
    <Card className="py-0">
      <EmptyState
        kind={EMPTY.filter}
        title="No log matches these filters"
        body={
          <>
            Nothing for <code className="font-mono text-slate-200">level:≥error</code> in the last 7 days.
          </>
        }
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
            >
              Clear filters
            </Button>
            <Button
              size="sm"
              variant="outline"
            >
              Widen to 14 d
            </Button>
          </>
        }
      />
    </Card>
    <Card className="py-0">
      <EmptyState
        kind={EMPTY.good}
        title="No alert is firing"
        body="14 rules are evaluated every minute."
      />
    </Card>
    <Card className="py-0">
      <ErrorState
        title="Couldn’t load the logs"
        body="The API answered 502 after 10 s. Other screens may still work."
        detail="GET /api/logs → 502"
        onRetry={() => undefined}
        retryLabel="Retry"
        copyLabel="Copy error"
      />
    </Card>
    <Card className="flex-row gap-6 px-6 py-4 font-mono text-sm text-slate-200">
      <span>
        GPU:{" "}
        <MissingValue
          value={null}
          format={String}
        />
      </span>
      <span>
        tokens:{" "}
        <MissingValue
          value={0}
          format={String}
        />
      </span>
    </Card>
  </div>
);
