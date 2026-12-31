import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module";
import { DevicesModule } from "./devices/devices.module";
import { DriverModule } from "./driver/driver.module";
import { FleetModule } from "./fleet/fleet.module";
import { HealthController } from "./health/health.controller";
import { NetworkModule } from "./network/network.module";
import { PrismaModule } from "./prisma/prisma.module";
import { PublicModule } from "./public/public.module";
import { ScheduleModule } from "./schedule/schedule.module";
import { TrackingModule } from "./tracking/tracking.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
    }),
    PrismaModule,
    AuthModule,
    DevicesModule,
    FleetModule,
    NetworkModule,
    ScheduleModule,
    DriverModule,
    TrackingModule,
    PublicModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
