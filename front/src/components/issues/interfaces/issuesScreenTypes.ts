import type { IssueDetail, IssueRow, OccurrenceSeries } from "@lib/issueTypes";

export type IssueDetailPanelProps = {
  fingerprint: string;
  onClose: () => void;
};

export type IssueOccurrencesProps = {
  series: OccurrenceSeries | null;
  error: string | null;
};

export type IssueTraceLinkProps = {
  issue: IssueDetail;
};

/** The axis an issue's counts sit on, as the server sent it. */
export type SparkWindow = { from: string; bucketMs: number };

export type IssueSparkProps = {
  row: IssueRow;
  /** Hot rows draw their trend in the error ink, the same threshold the dot uses. */
  hot: boolean;
  window: SparkWindow | null;
};
