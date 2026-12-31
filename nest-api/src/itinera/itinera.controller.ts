import { Public } from "@auth/public.decorator";
import { timingSafeCompare } from "@common/timing-safe";
import { parseEnv } from "@config/env.validation";
import { PrismaService } from "@db/prisma.service";
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { isSite, SITE_WHERE } from "@traffic/sites";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { FleetService } from "./fleet.service";
import { toFleetQuery } from "./fleet-rules";
import { ItineraService } from "./itinera.service";
import { siteForHost, toOperationQuery, toSeenQuery } from "./itinera-rules";
import { toTrafficQuery } from "./traffic-rules";

import type { FleetTraffic, OperationStats, OperationTraffic, SeenAnswer } from "@contracts/itinera";
import type { Request } from "express";
import type { SiteNaming, SiteRow } from "./interfaces/itinera-types";

export class OperationQueryDto {
  @IsOptional() @IsString() @MaxLength(64) service?: string;
  @IsOptional() @IsString() @MaxLength(253) host?: string;
  @IsOptional() @IsString() @MaxLength(16) method?: string;
  @IsOptional() @IsString() @MaxLength(255) route?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
}

export class TrafficQueryDto extends OperationQueryDto {
  @IsOptional() @IsString() @MaxLength(12) bucketMs?: string;
  @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}

export class FleetQueryDto {
  @IsOptional() @IsString() @MaxLength(16_384) apps?: string;
  @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}

export class SeenQueryDto {
  @IsOptional() @IsString() @MaxLength(64) service?: string;
  @IsOptional() @IsString() @MaxLength(253) host?: string;
  @IsOptional() @IsString() @MaxLength(16) method?: string;
  @IsOptional() @IsString() @MaxLength(255) path?: string;
  @IsOptional() @IsString() @MaxLength(3) status?: string;
  @IsOptional() @IsString() after?: string;
}

const BEARER = /^Bearer (.+)$/;

/**
 * Itinera's reads: an operation's production figures for its reference page and the access line one
 * console request left (IKN-124), the operation's traffic as mergeable histograms (IKN-160), and a day of the whole
 * fleet's in one call (IKN-161).
 *
 * `@Public()` because Itinera has no Iknos session, and the bearer token stands in for one. Itinera
 * runs on the same machine and calls `127.0.0.1:6900`, so the token never crosses the network.
 * Same answers as `/api/sli`: 503 when the token is not configured, 401 when it disagrees, 404 for
 * a service Iknos does not know, 422 for a service with no nginx access lines.
 */
@ApiTags("itinera")
@Controller("api/itinera")
export class ItineraController {
  private readonly token: string | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly itinera: ItineraService,
    private readonly fleet: FleetService,
  ) {
    this.token = parseEnv({ ...process.env }).itineraToken;
  }

  /** Requests per minute, 5xx rate and p95 per interval, and the last five 5xx of one operation. */
  @Public()
  @Get("operation")
  async operation(@Query() dto: OperationQueryDto, @Req() req: Request): Promise<OperationStats> {
    this.authorise(req);
    const query = toOperationQuery({ ...dto, service: await this.siteOf(dto) });
    return this.itinera.operation(query);
  }

  /**
   * One operation's calls, 5xx and latency histogram per interval, its status codes, its hours in the
   * caller's time zone and its last five 5xx, as far back as the lines are kept.
   */
  @Public()
  @Get("traffic")
  async traffic(@Query() dto: TrafficQueryDto, @Req() req: Request): Promise<OperationTraffic> {
    this.authorise(req);
    const query = toTrafficQuery({ ...dto, service: await this.siteOf(dto) });
    return this.itinera.traffic(query);
  }

  /**
   * The last 24 hours of every app of `apps`, a comma-separated list of `host/path`
   * (`arca.1991computer.com/api,life.1991computer.com/api`), in one answer. Only calls under each app's
   * path count, and health checks are left out. An app Iknos does not know comes back without figures.
   */
  @Public()
  @Get("fleet")
  async fleetTraffic(@Query() dto: FleetQueryDto, @Req() req: Request): Promise<FleetTraffic> {
    this.authorise(req);
    const { apps, timeZone } = toFleetQuery(dto);
    const rows = await this.siteRows();
    return this.fleet.traffic(
      apps.map((app) => ({ ...app, service: siteForHost(rows, app.host) })),
      timeZone,
    );
  }

  /** The first access line of exactly this request at or after `after`, or `null` while it is not stored yet. */
  @Public()
  @Get("seen")
  async seen(@Query() dto: SeenQueryDto, @Req() req: Request): Promise<SeenAnswer> {
    this.authorise(req);
    const query = toSeenQuery({ ...dto, service: await this.siteOf(dto) });
    return this.itinera.seen(query);
  }

  private authorise(req: Request): void {
    if (!this.token) throw new ServiceUnavailableException("the Itinera routes are not configured");
    const presented = BEARER.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!timingSafeCompare(this.token, presented)) throw new UnauthorizedException();
  }

  private siteRows(): Promise<SiteRow[]> {
    return this.prisma.service.findMany({
      where: { enabled: true, ...SITE_WHERE },
      select: { name: true, logGlob: true, hosts: true },
      orderBy: { name: "asc" },
    });
  }

  /**
   * The site the request names: by `service`, or by `host`, the domain a production base URL has,
   * which is how Itinera asks. A host is the site's when its row lists it in `hosts`, or when the
   * row's own access log is `<first label>.access.log` — the two ways DEPLOY.md files a site's lines.
   */
  private async siteOf(dto: SiteNaming): Promise<string> {
    if (dto.host) {
      const site = siteForHost(await this.siteRows(), dto.host);
      if (site === null) throw new NotFoundException(`no site serves '${dto.host}'`);
      return site;
    }
    const name = dto.service;
    if (!name) throw new BadRequestException("'service' or 'host' is required");
    const service = await this.prisma.service.findFirst({
      where: { name, enabled: true },
      select: { logGlob: true, hosts: true },
    });
    if (!service) throw new NotFoundException(`unknown service '${name}'`);
    if (!isSite(service)) throw new UnprocessableEntityException(`'${name}' has no nginx access log`);
    return name;
  }
}
