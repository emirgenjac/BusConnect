import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DeparturesService } from "../schedule/departures.service";
import { DriverDeparturesController } from "./driver-departures.controller";

@Module({
  imports: [AuthModule],
  controllers: [DriverDeparturesController],
  providers: [DeparturesService],
})
export class DriverModule {}
