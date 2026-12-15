/** How often a collector scrapes, and which host's services it scrapes and probes (IKN-122). */
export type ScrapeSettings = { scrapeIntervalMs: number; host: string };
