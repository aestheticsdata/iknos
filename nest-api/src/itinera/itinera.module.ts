import { Module } from "@nestjs/common";
import { ItineraController } from "./itinera.controller";
import { ItineraService } from "./itinera.service";

/** Itinera's reads of one operation and of one request's access line (IKN-124). */
@Module({
  controllers: [ItineraController],
  providers: [ItineraService],
})
export class ItineraModule {}
