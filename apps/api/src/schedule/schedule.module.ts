import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DeparturesController } from "./departures.controller";
import { DeparturesService } from "./departures.service";

@Module({
  imports: [AuthModule],
  controllers: [DeparturesController],
  providers: [DeparturesService],
})
export class ScheduleModule {}
