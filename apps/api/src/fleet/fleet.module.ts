import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BusesController } from "./buses.controller";
import { BusesService } from "./buses.service";

@Module({
  imports: [AuthModule],
  controllers: [BusesController],
  providers: [BusesService],
})
export class FleetModule {}
