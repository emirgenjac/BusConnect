import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DirectionsController } from "./directions.controller";
import { DirectionsService } from "./directions.service";
import { LinesController } from "./lines.controller";
import { LinesService } from "./lines.service";
import { StopsController } from "./stops.controller";
import { StopsService } from "./stops.service";

@Module({
  imports: [AuthModule],
  controllers: [LinesController, DirectionsController, StopsController],
  providers: [LinesService, DirectionsService, StopsService],
})
export class NetworkModule {}
