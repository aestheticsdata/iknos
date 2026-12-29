import { MetricsModule } from "@metrics/metrics.module";
import { Module } from "@nestjs/common";
import { CastellumController } from "./castellum.controller";
import { CastellumService } from "./castellum.service";

/** Castellum's read of the health and traffic of every service (IKN-154). */
@Module({
  imports: [MetricsModule],
  controllers: [CastellumController],
  providers: [CastellumService],
})
export class CastellumModule {}
