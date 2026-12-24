import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { hashDeviceToken } from "../tracking/hash-token";

export type DevicePublic = {
  id: string;
  name: string;
  busId: string | null;
  busCode: string | null;
  active: boolean;
  lastSeenAt: string | null;
};

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<DevicePublic[]> {
    const devices = await this.prisma.device.findMany({
      orderBy: { name: "asc" },
      include: { bus: true },
    });
    return devices.map((device) => this.toPublic(device));
  }

  async create(input: { name?: string; busId?: string | null }) {
    const name = input.name?.trim() ?? "";
    if (!name) {
      throw new BadRequestException("Naziv uređaja je obavezan");
    }

    const busId = await this.resolveBusId(input.busId);
    const token = randomBytes(24).toString("base64url");
    const device = await this.prisma.device.create({
      data: {
        name,
        tokenHash: hashDeviceToken(token),
        busId,
        active: true,
      },
      include: { bus: true },
    });

    return { ...this.toPublic(device), token };
  }

  async resolveActive(token: string) {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new UnauthorizedException("Nedostaje token uređaja");
    }

    const device = await this.prisma.device.findUnique({
      where: { tokenHash: hashDeviceToken(trimmed) },
    });
    if (!device || !device.active) {
      throw new UnauthorizedException("Uređaj nije prepoznat");
    }
    if (!device.busId) {
      throw new UnprocessableEntityException({
        code: "DEVICE_UNBOUND",
        message: "Uređaj nije vezan na autobus",
      });
    }
    return device;
  }

  private async resolveBusId(busId: string | null | undefined) {
    if (busId === undefined || busId === null || busId === "") {
      return null;
    }
    const bus = await this.prisma.bus.findUnique({ where: { id: busId } });
    if (!bus) {
      throw new NotFoundException("Autobus nije pronađen");
    }
    return bus.id;
  }

  private toPublic(device: {
    id: string;
    name: string;
    busId: string | null;
    active: boolean;
    lastSeenAt: Date | null;
    bus: { code: string } | null;
  }): DevicePublic {
    return {
      id: device.id,
      name: device.name,
      busId: device.busId,
      busCode: device.bus?.code ?? null,
      active: device.active,
      lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
    };
  }
}
