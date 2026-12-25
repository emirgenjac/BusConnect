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
import { DriversService, type DriverWrite } from "./drivers.service";

@Controller("drivers")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class DriversController {
  constructor(private readonly drivers: DriversService) {}

  @Get()
  list() {
    return this.drivers.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.drivers.get(id);
  }

  @Post()
  create(@Body() body: DriverWrite) {
    return this.drivers.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: DriverWrite) {
    return this.drivers.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.drivers.remove(id);
  }
}
