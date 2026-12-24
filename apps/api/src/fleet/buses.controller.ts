import { Controller, Get, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { PrismaService } from "../prisma/prisma.service";

@Controller("buses")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class BusesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.bus.findMany({
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        plate: true,
        capacity: true,
        active: true,
        notes: true,
      },
    });
  }
}
