import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import type { SessionUser } from "../auth/session";
import { DeparturesService } from "../schedule/departures.service";

@Controller("driver/departures")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("driver")
export class DriverDeparturesController {
  constructor(private readonly departures: DeparturesService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query("date") date?: string) {
    return this.departures.listForDriver(user.id, date);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.departures.getForDriver(user.id, id);
  }
}
