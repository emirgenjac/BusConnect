import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import type { SessionUser } from "../auth/session";
import {
  DeparturesService,
  type AssignmentWrite,
  type DepartureWrite,
  type StopTimesWrite,
} from "./departures.service";

@Controller("departures")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class DeparturesController {
  constructor(private readonly departures: DeparturesService) {}

  @Get()
  list(@Query("date") date?: string) {
    return this.departures.list(date);
  }

  @Get(":id/stop-times")
  listStopTimes(@Param("id") id: string) {
    return this.departures.listStopTimes(id);
  }

  @Put(":id/stop-times")
  replaceStopTimes(@Param("id") id: string, @Body() body: StopTimesWrite) {
    return this.departures.replaceStopTimes(id, body);
  }

  @Post(":id/assignment")
  assign(
    @Param("id") id: string,
    @Body() body: AssignmentWrite,
    @CurrentUser() user: SessionUser,
  ) {
    return this.departures.assign(id, body, user.id);
  }

  @Post(":id/cancel")
  cancel(@Param("id") id: string) {
    return this.departures.cancel(id);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.departures.get(id);
  }

  @Post()
  create(@Body() body: DepartureWrite) {
    return this.departures.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: DepartureWrite) {
    return this.departures.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.departures.remove(id);
  }
}
