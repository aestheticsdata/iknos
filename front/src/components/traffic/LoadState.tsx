import { LoadingNote } from "@components/states/LoadingNote";
import { TRAFFIC_TEXT } from "@text/traffic";

/** Reading, or the error with a retry — the two states before a traffic payload exists. */
export const LoadState = ({ error, onRetry }: LoadStateProps) => (
  <div className="flex h-full items-center justify-center bg-ink-950 px-3 text-row text-slate-400">
    {error !== null ? (
      <p>
        {error}{" "}
        <button
          type="button"
          onClick={onRetry}
          className="underline underline-offset-2 transition-colors duration-150 ease-out hover:text-slate-100"
          data-testid="traffic-retry"
        >
          {TRAFFIC_TEXT.retry}
        </button>
      </p>
    ) : (
      <LoadingNote>{TRAFFIC_TEXT.loading}</LoadingNote>
    )}
  </div>
);

type LoadStateProps = {
  error: string | null;
  onRetry: () => void;
};
