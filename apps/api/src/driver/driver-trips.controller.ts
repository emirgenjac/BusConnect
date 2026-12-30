import { Controller, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import type { SessionUser } from "../auth/session";
import { DeparturesService } from "../schedule/departures.service";

@Controller("driver/trips")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("driver")
export class DriverTripsController {
  constructor(private readonly departures: DeparturesService) {}

  @Post(":id/start")
  start(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.departures.startTrip(user.id, id);
  }

  @Post(":id/finish")
  finish(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.departures.finishTrip(user.id, id);
  }
}
