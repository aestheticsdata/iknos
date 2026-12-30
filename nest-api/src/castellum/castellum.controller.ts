import { Public } from "@auth/public.decorator";
import { timingSafeCompare } from "@common/timing-safe";
import { parseEnv } from "@config/env.validation";
import { SERIES_DAYS } from "@contracts/castellum";
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { CastellumService } from "./castellum.service";

import type { ServiceSeries, ServiceStates } from "@contracts/castellum";
import type { Request } from "express";

const BEARER = /^Bearer (.+)$/;

/** A string, converted by hand: the global pipe runs without `transform`. */
export class SeriesQueryDto {
  @IsOptional() @IsString() days?: string;
}

function daysOf({ days = String(SERIES_DAYS.least) }: SeriesQueryDto): number {
  const asked = Number(days);
  const { least, most } = SERIES_DAYS;
  if (Number.isInteger(asked) && asked >= least && asked <= most) return asked;
  throw new BadRequestException(`days must be a whole number from ${least} to ${most}`);
}

/**
 * Castellum's read of the whole registry: is each service up, and what traffic it has (IKN-154).
 *
 * `@Public()` because Castellum has no Iknos session, and the bearer token stands in for one, as for
 * `/api/sli`. Castellum's API is on ks-b, and nginx lets nobody else through.
 */
@ApiTags("castellum")
@Controller("api/castellum")
export class CastellumController {
  private readonly token: string | null;

  constructor(private readonly castellum: CastellumService) {
    this.token = parseEnv({ ...process.env }).castellumToken;
  }

  /** Status, requests a minute, 5xx share and p95 of every service. What Iknos does not know is `null`. */
  @Public()
  @Get("services")
  async services(@Req() req: Request): Promise<ServiceStates> {
    this.authorize(req);
    return this.castellum.services();
  }
  /** One service's requests a minute, 5xx share and p95 through the last days (IKN-158). */
  @Public()
  @Get("services/:service/series")
  async series(
    @Param("service") name: string,
    @Query() query: SeriesQueryDto,
    @Req() req: Request,
  ): Promise<ServiceSeries> {
    this.authorize(req);
    const series = await this.castellum.series(name, daysOf(query));
    if (!series) throw new NotFoundException("unknown service");
    return series;
  }

  private authorize(req: Request): void {
    if (!this.token) throw new ServiceUnavailableException("the Castellum route is not configured");
    const presented = BEARER.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!timingSafeCompare(this.token, presented)) throw new UnauthorizedException();
  }
}
