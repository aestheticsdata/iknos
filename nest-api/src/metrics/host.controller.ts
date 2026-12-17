import { availableParallelism } from "node:os";
import { DISK_CRITICAL_PCT, DISK_WARN_PCT } from "@alerts/thresholds";
import { HOST_LABEL } from "@config/host-label";
import { parseWindow } from "@logs/log-query";
import { Controller, Get, Inject, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { HostService } from "./host.service";
import { HostNowQueryDto, HostSeriesQueryDto } from "./host-query.dto";
import { overallLevel } from "./host-series";

import type { HostList, HostNow, HostSeries, HostThresholds } from "@contracts/host";

/** The disk rule's two lines, as every host response carries them. */
const DISK_THRESHOLDS: HostThresholds = { warnPct: DISK_WARN_PCT, criticalPct: DISK_CRITICAL_PCT };

/**
 * The machine behind the host badge (IKN-25), under the name the badge shows (IKN-65).
 *
 * Behind the global session guard like every route but `/health` — no `@Public()` here. How full
 * the disk is and how loaded the box is are a map of where it would hurt, and nobody's business
 * unsigned-in.
 */
@ApiTags("metrics")
@Controller("api/host")
export class HostController {
  constructor(
    private readonly host: HostService,
    @Inject(HOST_LABEL) private readonly label: string,
  ) {}

  /** The hosts the top bar shows a badge for, this one first (IKN-122). */
  @Get("list")
  async list(): Promise<HostList> {
    return { hosts: await this.host.hosts(this.label) };
  }

  /**
   * A badge's poll: the newest sample and its level. One indexed row. `?host=` names the machine
   * (IKN-122); absent, it is the one this API runs on.
   */
  @Get("now")
  async now(@Query() query: HostNowQueryDto): Promise<HostNow> {
    const host = query.host ?? this.label;
    const startedAt = performance.now();
    const reading = await this.host.now(host, availableParallelism());

    return {
      host,
      reading,
      level: overallLevel(reading),
      thresholds: DISK_THRESHOLDS,
      observedAt: new Date().toISOString(),
      meta: { tookMs: Math.round(performance.now() - startedAt) },
    };
  }

  /** CPU, memory, disk and load over the range the top bar is showing. */
  @Get("series")
  async series(@Query() query: HostSeriesQueryDto): Promise<HostSeries> {
    const host = query.host ?? this.label;
    const { from, to } = parseWindow(query);
    const startedAt = performance.now();
    const points = await this.host.series({ from, to }, host);

    return {
      host,
      from: from.toISOString(),
      to: to.toISOString(),
      ...points,
      thresholds: DISK_THRESHOLDS,
      meta: { tookMs: Math.round(performance.now() - startedAt) },
    };
  }
}
