import { Module } from "@nestjs/common";
import { FleetService } from "./fleet.service";
import { ItineraController } from "./itinera.controller";
import { ItineraService } from "./itinera.service";

/** Itinera's reads: one operation, one request's access line (IKN-124), and the whole fleet (IKN-161). */
@Module({
  controllers: [ItineraController],
  providers: [ItineraService, FleetService],
})
export class ItineraModule {}
