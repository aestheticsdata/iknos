import { parseCombined } from "@ingest/nginx-parser";
import { createClient } from "redis";
import { WHOIS_STATUS } from "../src/contracts/whois";
import { WHOIS_PREFIX, WHOIS_TTL_SECONDS } from "../src/whois/whois.service";
import { PROFILES } from "./profiles";

import type { LogRecord } from "@ingest/log-record";
import type { IpWhois } from "../src/contracts/whois";

/**
 * A week of visits for the Traffic screen (LAN-176). Traffic reads only nginx access lines, and the
 * corpus had none: the screen showed the live fleet's last minutes, four addresses and no source.
 * These are the lines nginx would have written for the mock sites — people arriving from search,
 * a forge, a news site or a link; crawlers and link previews; a scanner knocking on `/wp-login.php`
 * — in ks-b's `main` format, read by the production `parseCombined`, so a line Traffic would
 * misread is misread here too. Every address is in a documentation range (RFC 5737, RFC 3849), and
 * the whois cache is primed with an invented answer for each, so the countries column is filled and
 * no lookup ever leaves the laptop. Deterministic for a given `endMs`.
 */

const DAY_MS = 86_400_000;
const DAYS = 7;

/** The mock sites: every registry row the fleet gives a vhost, with its daily human visitors. */
const SITES: Record<string, { host: string; daily: number }> = {
  "fathom-front": { host: "fathom.example.net", daily: 120 },
  "beacon-front": { host: "beacon.example.net", daily: 95 },
  "ember-front": { host: "ember.example.net", daily: 70 },
  "atlas-front": { host: "atlas.example.net", daily: 60 },
  "cinder-front": { host: "cinder.example.net", daily: 48 },
  "keystone-front": { host: "keystone.example.net", daily: 40 },
  "dovetail-front": { host: "dovetail.example.net", daily: 32 },
  "gale-front": { host: "gale.example.net", daily: 26 },
};

const REFERRERS: readonly [string, number][] = [
  ["-", 34],
  ["https://www.google.com/", 30],
  ["https://duckduckgo.com/", 7],
  ["https://www.bing.com/", 4],
  ["https://github.com/", 9],
  ["https://news.ycombinator.com/", 5],
  ["https://www.linkedin.com/", 6],
  ["https://www.reddit.com/", 3],
  ["https://t.co/", 2],
];

const BROWSERS: readonly [string, number][] = [
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    26,
  ],
  [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    22,
  ],
  [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    18,
  ],
  [
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    11,
  ],
  ["Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0", 9],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    8,
  ],
  [
    "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    3,
  ],
];

/** Crawlers and previews, each with how many requests a day it makes per site. */
const BOTS: readonly [string, number][] = [
  ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", 9],
  ["Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", 5],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)", 4],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)", 3],
  ["Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", 4],
  ["LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)", 1],
  ["Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", 1],
];

const PROBES = [
  "/wp-login.php",
  "/.env",
  "/xmlrpc.php",
  "/.git/config",
  "/phpmyadmin/",
  "/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php",
];

const COUNTRIES: readonly [string, string, string, number][] = [
  ["France", "FR", "Paris", 22],
  ["United States", "US", "New York", 20],
  ["Germany", "DE", "Berlin", 10],
  ["United Kingdom", "GB", "London", 8],
  ["Canada", "CA", "Montreal", 6],
  ["Netherlands", "NL", "Amsterdam", 5],
  ["Spain", "ES", "Madrid", 4],
  ["Switzerland", "CH", "Zurich", 3],
  ["Belgium", "BE", "Brussels", 3],
  ["India", "IN", "Bengaluru", 4],
  ["Brazil", "BR", "São Paulo", 3],
  ["Japan", "JP", "Tokyo", 3],
  ["Sweden", "SE", "Stockholm", 2],
  ["Poland", "PL", "Warsaw", 2],
];

/** Invented networks — no real operator is named. */
const NETWORKS = ["Northwind Broadband", "Contoso Fiber", "Fabrikam Mobile", "Tailspin Cable", "Litware Telecom"];

const ASSETS = ["/_next/static/chunks/main-app.js", "/_next/static/css/app.css", "/favicon.ico"];

const random = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

type Draw = () => number;

const weighted = <T>(draw: Draw, items: readonly (readonly [...unknown[]])[], weightAt: number) => {
  const total = items.reduce((sum, item) => sum + (item[weightAt] as number), 0);
  let pick = draw() * total;
  for (const item of items) {
    pick -= item[weightAt] as number;
    if (pick <= 0) return item as T;
  }
  return items[items.length - 1] as T;
};

/** A documentation address: most visitors on v6 (2001:db8::/32), the rest on the three v4 blocks. */
const addressFor = (index: number) => {
  if (index % 4 === 0) {
    const blocks = ["192.0.2", "198.51.100", "203.0.113"];
    return `${blocks[index % 3]}.${((index >> 2) % 254) + 1}`;
  }
  return `2001:db8:${(index % 61).toString(16)}:${((index * 7919) % 65_536).toString(16)}::${(index % 4093).toString(16)}`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");
const timeLocal = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;
};

type Hit = { ip: string; ts: number; path: string; status: number; referrer: string; agent: string; host: string };

const lineOf = (hit: Hit, draw: Draw) => {
  const bytes = hit.status === 200 ? 8_000 + Math.floor(draw() * 60_000) : 150 + Math.floor(draw() * 400);
  const seconds = (0.02 + draw() * (hit.path.startsWith("/_next") ? 0.02 : 0.35)).toFixed(3);
  return `${hit.ip} - - [${timeLocal(hit.ts)}] "GET ${hit.path} HTTP/1.1" ${hit.status} ${bytes} "${hit.referrer}" "${hit.agent}" "-" ${seconds} "${hit.status}" "${hit.host}"`;
};

/** People come in the afternoon and evening, few at night. */
const hourWeight = (hour: number) =>
  0.25 + Math.max(0, Math.sin(((hour - 6) / 24) * 2 * Math.PI)) + (hour >= 19 && hour <= 22 ? 0.3 : 0);

export type MockTraffic = { records: LogRecord[]; whois: IpWhois[] };

export function mockTraffic(endMs: number): MockTraffic {
  const draw = random(176);
  const hits: (Hit & { service: string })[] = [];
  const countryOf = new Map<string, (typeof COUNTRIES)[number]>();
  let nextAddress = 1;
  const visitor = () => {
    const ip = addressFor(nextAddress++);
    countryOf.set(ip, weighted(draw, COUNTRIES, 3));
    return ip;
  };
  /* A share of each day's visitors are returning ones, from yesterday's pool. */
  let returning: string[] = [];

  for (const [service, site] of Object.entries(SITES)) {
    const pages = (PROFILES.find((profile) => profile.name === service)?.routes ?? [])
      .filter((route) => route.method === "GET" && !route.route.startsWith("/api"))
      .map((route) => route.route);
    const paths = pages.length > 0 ? pages : ["/"];

    for (let day = DAYS; day > 0; day -= 1) {
      const dayStart = endMs - day * DAY_MS;
      // A launch-day spike five days back on the busiest site, from a news link.
      const spike = service === "fathom-front" && day === 5;
      const count = Math.round(site.daily * (0.75 + 0.5 * draw()) * (spike ? 3.2 : 1));
      const today: string[] = [];
      for (let v = 0; v < count; v += 1) {
        let at = dayStart + draw() * DAY_MS;
        while (draw() * 1.6 > hourWeight(new Date(at).getUTCHours())) at = dayStart + draw() * DAY_MS;
        if (at >= endMs) continue;
        const ip = returning.length > 0 && draw() < 0.18 ? returning[Math.floor(draw() * returning.length)] : visitor();
        today.push(ip);
        const agent = weighted<[string, number]>(draw, BROWSERS, 1)[0];
        const referrer =
          spike && draw() < 0.6 ? "https://news.ycombinator.com/" : weighted<[string, number]>(draw, REFERRERS, 1)[0];
        const views = 1 + Math.floor(draw() * draw() * 5);
        let ts = at;
        for (let p = 0; p < views; p += 1) {
          const path = p === 0 && draw() < 0.55 ? paths[0] : paths[Math.floor(draw() * paths.length)];
          hits.push({
            service,
            ip,
            ts,
            path,
            status: 200,
            referrer: p === 0 ? referrer : `https://${site.host}/`,
            agent,
            host: site.host,
          });
          if (p === 0) {
            for (const asset of ASSETS) {
              if (draw() < 0.7) {
                hits.push({
                  service,
                  ip,
                  ts: ts + 120,
                  path: asset,
                  status: 200,
                  referrer: `https://${site.host}${path}`,
                  agent,
                  host: site.host,
                });
              }
            }
          }
          ts += 15_000 + draw() * 120_000;
        }
      }
      returning = today;

      for (const [agent, perDay] of BOTS) {
        const n = Math.round(perDay * (0.5 + draw()));
        for (let b = 0; b < n; b += 1) {
          const ts = dayStart + draw() * DAY_MS;
          if (ts >= endMs) continue;
          const ip = visitor();
          hits.push({
            service,
            ip,
            ts,
            path: paths[Math.floor(draw() * paths.length)],
            status: 200,
            referrer: "-",
            agent,
            host: site.host,
          });
        }
      }

      if (draw() < 0.6) {
        const ip = visitor();
        const ts = dayStart + draw() * DAY_MS;
        if (ts < endMs) {
          for (const [i, path] of PROBES.entries()) {
            hits.push({
              service,
              ip,
              ts: ts + i * 400,
              path,
              status: 404,
              referrer: "-",
              agent: "Mozilla/5.0 zgrab/0.x",
              host: site.host,
            });
          }
        }
      }
    }
  }

  const records = hits
    .filter((hit) => hit.ts < endMs)
    .map((hit) => parseCombined(lineOf(hit, draw), hit.service))
    .filter((record): record is LogRecord => record !== null);

  const fetchedAt = new Date(endMs).toISOString();
  const whois = [...countryOf.entries()].map(
    ([ip, [country, countryCode, city]], i): IpWhois => ({
      ip,
      status: WHOIS_STATUS.found,
      reason: null,
      country,
      countryCode,
      region: null,
      city,
      asn: 64_496 + (i % 15),
      org: NETWORKS[i % NETWORKS.length],
      isp: NETWORKS[i % NETWORKS.length],
      domain: null,
      fetchedAt,
      cached: false,
    }),
  );
  return { records, whois };
}

/** The whois answers into the API's cache, as `WhoisService.store` writes them. */
export async function primeWhois(whois: readonly IpWhois[], redisUrl: string): Promise<number> {
  const client = createClient({ url: redisUrl });
  await client.connect();
  try {
    for (const answer of whois) {
      await client.set(`${WHOIS_PREFIX}${answer.ip}`, JSON.stringify(answer), { EX: WHOIS_TTL_SECONDS });
    }
    return whois.length;
  } finally {
    await client.quit();
  }
}
