import { LATENCY_P95_MS } from "@alerts/thresholds";
import { PrismaService } from "@db/prisma.service";
import { parseWindow } from "@logs/log-query";
import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { fleetKpis, fleetRows } from "./fleet-routes";
import { RouteMetricsService } from "./route-metrics.service";
import { SignalsQueryDto } from "./service-view.controller";

import type { FleetRouteList } from "@contracts/route-metrics";
import type { ServiceRoutes } from "./interfaces/fleet-routes-types";

/**
 * HTTP routes across every scraped service (IKN-135's metrics screen).
 *
 * A fan-out over the per-service route lists rather than one new query: a handful of services
 * expose `/metrics`, each list is the read the per-service table already makes, and the merge is a
 * pure function with its own spec. Services are read one after the other, not in parallel, so the
 * screen never stacks several of the expensive sample sorts (IKN-66) on the database at once.
 */
@ApiTags("metrics")
@Controller("api/routes")
export class FleetRoutesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly routeMetrics: RouteMetricsService,
  ) {}

  @Get()
  async list(@Query() query: SignalsQueryDto): Promise<FleetRouteList> {
    const window = parseWindow(query);
    const startedAt = performance.now();
    const services = await this.prisma.service.findMany({
      where: { enabled: true, metricsUrl: { not: null } },
      select: { name: true },
      orderBy: { name: "asc" },
    });

    const lists: ServiceRoutes[] = [];
    for (const service of services) {
      const list = await this.routeMetrics.routes(service.name, window.from, window.to);
      lists.push({ service: service.name, routes: list.routes });
    }
    const routes = fleetRows(lists);

    return {
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      p95ThresholdMs: LATENCY_P95_MS,
      services: services.map((service) => service.name),
      kpis: fleetKpis(routes, window),
      routes,
      meta: { tookMs: Math.round(performance.now() - startedAt) },
    };
  }
}
