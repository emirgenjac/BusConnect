import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { StopsService, type StopWrite } from "./stops.service";

@Controller("stops")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class StopsController {
  constructor(private readonly stops: StopsService) {}

  @Get()
  list() {
    return this.stops.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.stops.get(id);
  }

  @Post()
  create(@Body() body: StopWrite) {
    return this.stops.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: StopWrite) {
    return this.stops.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.stops.remove(id);
  }
}
