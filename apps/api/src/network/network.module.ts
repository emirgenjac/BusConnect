import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DirectionsController } from "./directions.controller";
import { DirectionsService } from "./directions.service";
import { LinesController } from "./lines.controller";
import { LinesService } from "./lines.service";

@Module({
  imports: [AuthModule],
  controllers: [LinesController, DirectionsController],
  providers: [LinesService, DirectionsService],
})
export class NetworkModule {}
