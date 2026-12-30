import { Injectable } from "@nestjs/common";
import { ZeusClient } from "./zeus-client";
import { ZEUS_ENDPOINT } from "./zeus-names";

import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type { CallCount, ExternalApi, ExternalCall } from "./interfaces/zeus-types";

const SEND_EVERY_MS = 5 * 60_000;
const MINUTE_MS = 60_000;

/**
 * Failures reported one by one in a minute. Zeus takes 60 reports a minute from an app, all kinds
 * together, and the AI quality screen asks Spira about every ticket at once: without this, a Spira
 * that is down would push the crons' reports out. The five-minute count still has every failure.
 */
export const FAILURE_REPORTS_PER_MINUTE = 10;

/**
 * The calls to outside services, for Zeus: a failure at once, and the count of all of them every
 * five minutes. The caller waits for neither.
 */
@Injectable()
export class ExternalCalls implements OnApplicationBootstrap, OnApplicationShutdown {
  private counts = new Map<ExternalApi, CallCount>();
  private windowStart = new Date();
  private timer: NodeJS.Timeout | undefined;
  private failureMinute = { start: 0, reports: 0 };

  constructor(private readonly zeus: ZeusClient) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.sendCounts(), SEND_EVERY_MS).unref();
  }

  /** Every deploy restarts the API: the last minutes are sent once the requests in flight are done (IKN-80). */
  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.sendCounts();
  }

  /** Called when the call has ended. `failure` leaves the server: a status or a code, never a message. */
  record({ api, startedAt, failure }: ExternalCall): void {
    const durationMs = Math.max(0, Date.now() - +startedAt);
    const count = this.counts.get(api) ?? { total: 0, failed: 0, sumMs: 0, maxMs: 0 };
    this.counts.set(api, {
      total: count.total + 1,
      failed: count.failed + (failure === null ? 0 : 1),
      sumMs: count.sumMs + durationMs,
      maxMs: Math.max(count.maxMs, durationMs),
    });
    if (failure === null || !this.mayReportFailure()) return;
    void this.zeus.send(ZEUS_ENDPOINT.callFailures, {
      api,
      occurredAt: startedAt.toISOString(),
      durationMs,
      summary: failure,
    });
  }

  private mayReportFailure(): boolean {
    const now = Date.now();
    if (now - this.failureMinute.start >= MINUTE_MS) this.failureMinute = { start: now, reports: 0 };
    this.failureMinute.reports += 1;
    return this.failureMinute.reports <= FAILURE_REPORTS_PER_MINUTE;
  }

  /** A service nobody called has no count, so nothing is sent about it. */
  private async sendCounts(): Promise<void> {
    const counts = this.counts;
    const windowStart = this.windowStart.toISOString();
    this.counts = new Map();
    this.windowStart = new Date();
    const windowEnd = this.windowStart.toISOString();

    await Promise.all(
      [...counts].map(([api, { total, failed, sumMs, maxMs }]) =>
        this.zeus.send(ZEUS_ENDPOINT.callRollups, {
          api,
          windowStart,
          windowEnd,
          totalCalls: total,
          failedCalls: failed,
          avgDurationMs: Math.round(sumMs / total),
          maxDurationMs: maxMs,
        }),
      ),
    );
  }
}
