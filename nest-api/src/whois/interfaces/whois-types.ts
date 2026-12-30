import type { IpWhois } from "@contracts/whois";
import type { ExternalCalls } from "@src/zeus/external-calls";

/** The slice of `fetch` the lookup uses — injectable, so tests never open a socket. */
export type WhoisFetch = (url: string, init: RequestInit) => Promise<WhoisResponse>;

/** As much of a `Response` as the lookup reads. */
export type WhoisResponse = Pick<Response, "status" | "text">;

/**
 * Where answers are kept between clicks. Redis in the app; a `Map` in the specs.
 *
 * Both methods may throw — Redis is shared and can be down — and the service treats a throw as a
 * miss or a skipped write, never as a failed lookup.
 */
export type WhoisCache = {
  get: (key: string) => Promise<string | null>;
  set: (entry: WhoisCacheEntry) => Promise<void>;
};

export type WhoisCacheEntry = { key: string; value: string; ttlSeconds: number };

/** What the lookup is built with. `timeoutMs` is `WHOIS_TIMEOUT_MS` unless a spec shortens it. */
export type WhoisOptions = {
  cache: WhoisCache;
  fetchImpl: WhoisFetch;
  calls: ExternalCalls;
  timeoutMs?: number;
};

/** What the provider's answer comes to, and why the call failed when it did — a status or a code, for Zeus. */
export type ProviderAnswer = { whois: IpWhois; failure: string | null };
