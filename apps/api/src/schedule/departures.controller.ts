import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import {
  DeparturesService,
  type DepartureWrite,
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
