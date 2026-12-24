import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DeviceGuard } from "./device.guard";
import { DevicesController } from "./devices.controller";
import { DevicesService } from "./devices.service";

@Module({
  imports: [AuthModule],
  controllers: [DevicesController],
  providers: [DevicesService, DeviceGuard],
  exports: [DevicesService, DeviceGuard],
})
export class DevicesModule {}
