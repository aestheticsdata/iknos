import { ErrorState } from "@components/states/ErrorState";
import { TableSkeleton } from "@components/states/TableSkeleton";
import { TRACES_TEXT } from "@text/traces";

import type { PolledStateProps } from "@components/states/interfaces/stateTypes";

/**
 * What a polled resource shows before it has data (IKN-136): a skeleton while it loads, the error
 * with Retry once it failed. Replaces the AI screens' old one-line `LoadState`.
 */
export const PolledState = <T,>({ polled }: PolledStateProps<T>) =>
  polled.error !== null ? (
    <ErrorState
      title={polled.error}
      onRetry={polled.reload}
      retryLabel={TRACES_TEXT.retry}
      copyLabel={TRACES_TEXT.retry}
      className="p-6"
    />
  ) : (
    <TableSkeleton />
  );
