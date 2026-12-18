import type { IssueDetail, OccurrenceSeries } from "@lib/issueTypes";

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
