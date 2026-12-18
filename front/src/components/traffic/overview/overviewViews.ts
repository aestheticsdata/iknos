import { TRAFFIC_TEXT } from "@text/traffic";

/** What the overview's chart card shows (IKN-130). */
export const OVERVIEW_VIEW = {
  visitors: "visitors",
  pageViews: "pageViews",
  sources: "sources",
} as const;

export const OVERVIEW_VIEW_OPTIONS = [
  { value: OVERVIEW_VIEW.visitors, label: TRAFFIC_TEXT.viewVisitors },
  { value: OVERVIEW_VIEW.pageViews, label: TRAFFIC_TEXT.viewPageViews },
  { value: OVERVIEW_VIEW.sources, label: TRAFFIC_TEXT.viewSources },
];

/** What the per-site chart shows. */
export const SITE_VIEW = {
  visitors: "visitors",
  pageViews: "pageViews",
  humansOnly: "humansOnly",
} as const;

export const SITE_VIEW_OPTIONS = [
  { value: SITE_VIEW.visitors, label: TRAFFIC_TEXT.viewVisitors },
  { value: SITE_VIEW.pageViews, label: TRAFFIC_TEXT.viewPageViews },
  { value: SITE_VIEW.humansOnly, label: TRAFFIC_TEXT.viewHumansOnly },
];
