import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BusesController } from "./buses.controller";

@Module({
  imports: [AuthModule],
  controllers: [BusesController],
})
export class FleetModule {}
