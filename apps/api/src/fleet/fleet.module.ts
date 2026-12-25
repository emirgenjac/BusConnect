import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BusesController } from "./buses.controller";
import { BusesService } from "./buses.service";
import { DriversController } from "./drivers.controller";
import { DriversService } from "./drivers.service";

@Module({
  imports: [AuthModule],
  controllers: [BusesController, DriversController],
  providers: [BusesService, DriversService],
})
export class FleetModule {}
