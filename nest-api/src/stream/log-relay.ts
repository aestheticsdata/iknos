import { logger } from "@common/logger";
import { Injectable } from "@nestjs/common";
import { RedisService } from "@redis/redis.service";
import { LogBus } from "./log-bus";

import type { LogRecord } from "@ingest/log-record";
import type { RecordSink } from "@ingest/writer";
import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type { RedisClientType } from "redis";

/**
 * The live tail across hosts (IKN-122).
 *
 * The tail streams from the in-process `LogBus`, which only the central process's own writer feeds.
 * A collector on another host writes into the same database, and publishes each committed record on
 * this Redis channel (the central Redis, through the collector's tunnel); the central process
 * subscribes and puts them on its bus. Fire and forget, like the bus: a line that misses the relay
 * is still in `log_entry`, only not on a screen that was already open.
 */
export const LOG_RELAY_CHANNEL = "iknos:log-relay";

/** The collector's side: what its writer publishes to after each commit. */
@Injectable()
export class LogRelayPublisher implements RecordSink {
  constructor(private readonly redis: RedisService) {}

  emit(record: LogRecord): void {
    const client = this.redis.getClient();
    if (!client.isReady) return;
    client.publish(LOG_RELAY_CHANNEL, JSON.stringify(record)).catch(() => undefined);
  }
}

/** A relayed record back into a `LogRecord`: JSON carried its date as a string. */
export function reviveRecord(json: string): LogRecord | null {
  try {
    const raw = JSON.parse(json) as LogRecord & { ts: string };
    const ts = new Date(raw.ts);
    if (typeof raw.service !== "string" || Number.isNaN(+ts)) return null;
    return { ...raw, ts };
  } catch {
    return null;
  }
}

/** The central side: the collectors' records, onto the bus the tail reads. */
@Injectable()
export class LogRelaySubscriber implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscriber: RedisClientType | null = null;

  constructor(
    private readonly redis: RedisService,
    private readonly bus: LogBus,
  ) {}

  onApplicationBootstrap(): void {
    // A subscribed connection can issue nothing else, so it is its own, with the same settings.
    const subscriber = this.redis.getClient().duplicate();
    subscriber.on("error", (err: Error) => logger.warn({ err }, "log relay: Redis unavailable"));
    this.subscriber = subscriber as RedisClientType;
    // Not awaited, for the reason `RedisService.onModuleInit` gives: a Redis that is down must not
    // hold the boot.
    void subscriber
      .connect()
      .then(() =>
        subscriber.subscribe(LOG_RELAY_CHANNEL, (message: string) => {
          const record = reviveRecord(message);
          if (record !== null) this.bus.emit(record);
        }),
      )
      .catch((err: Error) => logger.warn({ err }, "log relay: not subscribed"));
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.subscriber?.isOpen) await this.subscriber.quit();
  }
}
