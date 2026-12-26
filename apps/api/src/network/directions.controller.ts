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
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import {
  DirectionsService,
  type DirectionStopsWrite,
  type DirectionWrite,
} from "./directions.service";

@Controller("directions")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class DirectionsController {
  constructor(private readonly directions: DirectionsService) {}

  @Get()
  list(@Query("lineId") lineId?: string) {
    return this.directions.list(lineId);
  }

  @Get(":id/stops")
  listStops(@Param("id") id: string) {
    return this.directions.listStops(id);
  }

  @Put(":id/stops")
  replaceStops(@Param("id") id: string, @Body() body: DirectionStopsWrite) {
    return this.directions.replaceStops(id, body);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.directions.get(id);
  }

  @Post()
  create(@Body() body: DirectionWrite) {
    return this.directions.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: DirectionWrite) {
    return this.directions.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.directions.remove(id);
  }
}
