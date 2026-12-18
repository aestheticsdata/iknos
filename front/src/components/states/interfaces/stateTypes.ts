import type { Polled } from "@lib/usePolledResource";
/**
 * The three empty states of theme D (IKN-127, `docs/design/theme-d/screens/15-states-empty-loading-error.png`):
 * a filter that matched nothing, nothing yet (good news), a feature the service has not set up.
 */
export const EMPTY = { filter: "filter", good: "good", setup: "setup" } as const;
export type EmptyKind = (typeof EMPTY)[keyof typeof EMPTY];

export type EmptyStateProps = {
  kind: EmptyKind;
  title: string;
  /** One short line saying what to do next. */
  body?: React.ReactNode;
  /** Buttons or a link, drawn under the body. */
  actions?: React.ReactNode;
  className?: string;
};

export type ErrorStateProps = {
  title: string;
  body?: React.ReactNode;
  /** The raw error, copied by "Copy error". */
  detail?: string;
  onRetry?: () => void;
  retryLabel: string;
  copyLabel: string;
  className?: string;
};

export type SkeletonProps = {
  className?: string;
};

export type TableSkeletonProps = SkeletonProps & {
  rows?: number;
};

export type PolledStateProps<T> = {
  polled: Polled<T>;
};

export type ScreenNoticeProps = {
  children: React.ReactNode;
};

export type LoadingNoteProps = {
  /** The word for what is in flight — a stem from `text/`, never ending in dots. */
  children?: React.ReactNode;
  className?: string;
};
