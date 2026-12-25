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
import { BusesService, type BusWrite } from "./buses.service";

@Controller("buses")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class BusesController {
  constructor(private readonly buses: BusesService) {}

  @Get()
  list() {
    return this.buses.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.buses.get(id);
  }

  @Post()
  create(@Body() body: BusWrite) {
    return this.buses.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: BusWrite) {
    return this.buses.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.buses.remove(id);
  }
}
