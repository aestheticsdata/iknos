import { IsOptional, IsString, MaxLength } from "class-validator";
import { SignalsQueryDto } from "./service-view.controller";

/** `?host=` on the host routes (IKN-122): `host_sample.host`'s width. */
export class HostNowQueryDto {
  @IsOptional() @IsString() @MaxLength(64) host?: string;
}

export class HostSeriesQueryDto extends SignalsQueryDto {
  @IsOptional() @IsString() @MaxLength(64) host?: string;
}
