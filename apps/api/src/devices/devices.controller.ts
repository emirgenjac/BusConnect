import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { DevicesService } from "./devices.service";

type CreateDeviceBody = {
  name?: string;
  busId?: string | null;
};

@Controller("devices")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  list() {
    return this.devices.list();
  }

  @Post()
  create(@Body() body: CreateDeviceBody) {
    return this.devices.create(body);
  }
}
