import { Public } from "@auth/public.decorator";
import { timingSafeCompare } from "@common/timing-safe";
import { parseEnv } from "@config/env.validation";
import { PrismaService } from "@db/prisma.service";
import {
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
import { isSite } from "@traffic/sites";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { ItineraService } from "./itinera.service";
import { toOperationQuery, toSeenQuery } from "./itinera-rules";

import type { OperationStats, SeenAnswer } from "@contracts/itinera";
import type { Request } from "express";

export class OperationQueryDto {
  @IsOptional() @IsString() @MaxLength(64) service?: string;
  @IsOptional() @IsString() @MaxLength(16) method?: string;
  @IsOptional() @IsString() @MaxLength(255) route?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
}

export class SeenQueryDto {
  @IsOptional() @IsString() @MaxLength(64) service?: string;
  @IsOptional() @IsString() @MaxLength(16) method?: string;
  @IsOptional() @IsString() @MaxLength(255) path?: string;
  @IsOptional() @IsString() @MaxLength(3) status?: string;
  @IsOptional() @IsString() after?: string;
}

const BEARER = /^Bearer (.+)$/;

/**
 * Itinera's two reads (IKN-124): an operation's production figures for its reference page, and the
 * access line one console request left.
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
  ) {
    this.token = parseEnv({ ...process.env }).itineraToken;
  }

  /** Requests per minute, 5xx rate and p95 per interval, and the last five 5xx of one operation. */
  @Public()
  @Get("operation")
  async operation(@Query() dto: OperationQueryDto, @Req() req: Request): Promise<OperationStats> {
    this.authorise(req);
    const query = toOperationQuery(dto);
    await this.requireSite(query.service);
    return this.itinera.operation(query);
  }

  /** The first access line of exactly this request at or after `after`, or `null` while it is not stored yet. */
  @Public()
  @Get("seen")
  async seen(@Query() dto: SeenQueryDto, @Req() req: Request): Promise<SeenAnswer> {
    this.authorise(req);
    const query = toSeenQuery(dto);
    await this.requireSite(query.service);
    return this.itinera.seen(query);
  }

  private authorise(req: Request): void {
    if (!this.token) throw new ServiceUnavailableException("the Itinera routes are not configured");
    const presented = BEARER.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!timingSafeCompare(this.token, presented)) throw new UnauthorizedException();
  }

  private async requireSite(name: string): Promise<void> {
    const service = await this.prisma.service.findFirst({
      where: { name, enabled: true },
      select: { logGlob: true, hosts: true },
    });
    if (!service) throw new NotFoundException(`unknown service '${name}'`);
    if (!isSite(service)) throw new UnprocessableEntityException(`'${name}' has no nginx access log`);
  }
}
