import type { LogDetail, LogRow } from "@lib/logTypes";

/** What `useLogDetail` hands back for the line in the panel. */
export type DetailFetch = {
  detail: LogDetail | null;
  loading: boolean;
  error: string | null;
};

export type LogDetailPanelProps = {
  row: LogRow;
  fetch: DetailFetch;
  onClose: () => void;
  onOpenTrace: (traceId: string) => void;
  onOpenIssue: (row: LogRow) => void;
};

export type DetailRowProps = {
  row: LogRow;
};

export type DetailMetaProps = {
  row: LogRow;
  whoisOpen: boolean;
  onToggleWhois: () => void;
  onOpenTrace: (traceId: string) => void;
};

export type TraceSectionProps = {
  traceId: string;
  onOpenTrace: (traceId: string) => void;
};

export type SimilarSectionProps = {
  row: LogRow;
  onOpenIssue: (row: LogRow) => void;
};

export type WhoisSectionProps = {
  ip: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type JsonBlockProps = {
  value: unknown;
};

export type DetailActionsProps = {
  row: LogRow;
  onOpenIssue: (row: LogRow) => void;
};
