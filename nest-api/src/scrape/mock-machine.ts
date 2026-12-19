import type { ScrapeIo } from "./scrape.service";

/**
 * The mock world's machine (IKN-65, LAN-176). On a laptop running the mock fleet the host sampler
 * would otherwise read the laptop itself — its memory, its disk, its load — and put them on the
 * Hosts screen as `web01`, firing the disk rule over a corpus whose machine sits at 59 %. With
 * `IKNOS_MOCK_MACHINE=1` the sampler reads this instead: the same box `mock/host.json` describes
 * (8 cores, 8 GB, a 168 GB disk), carrying on from it with a slow daily rhythm and some noise.
 * Only the machine is replaced; the pm2 list, the scrapes and the probes stay real.
 */

const GIB = 1024 ** 3;
const CORES = 8;
const MEM_TOTAL = 8_326_512_640;
const DISK_TOTAL = 168_577_851_392;
const DISK_USED = 99_630_000_000;
const BLOCK = 4096;
const DAY_MS = 86_400_000;

/** 0 at 04:00, 1 at 16:00. */
const dayLoad = (now: number) => 0.5 - 0.5 * Math.cos(((now % DAY_MS) / DAY_MS - 4 / 24) * 2 * Math.PI);

export function mockMachineIo(real: ScrapeIo): ScrapeIo {
  let busy = 0;
  let total = 0;
  const cpuPct = (now: number) => 12 + 14 * dayLoad(now) + 8 * Math.random();

  return {
    ...real,
    // A /proc/stat whose counters grow by exactly the share `cpuPct` asks for between two reads.
    readProcStat: async () => {
      const now = Date.now();
      const tick = 3_000;
      const share = cpuPct(now) / 100;
      busy += Math.round(tick * share);
      total += tick;
      return `cpu  ${busy} 0 0 ${total - busy} 0 0 0 0 0 0\n`;
    },
    cores: () => CORES,
    loadavg: () => {
      const base = 0.5 + 1.1 * dayLoad(Date.now());
      return [base + 0.4 * Math.random(), base * 0.85, base * 0.75];
    },
    totalmem: () => MEM_TOTAL,
    freemem: () => MEM_TOTAL - Math.round((4.1 + 0.6 * dayLoad(Date.now()) + 0.2 * Math.random()) * GIB),
    statfs: async () => {
      const blocks = Math.floor(DISK_TOTAL / BLOCK);
      const free = blocks - Math.floor(DISK_USED / BLOCK);
      return { bsize: BLOCK, blocks, bfree: free, bavail: free };
    },
  };
}
