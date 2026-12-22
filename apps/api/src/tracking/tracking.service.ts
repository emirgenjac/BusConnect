import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { hashDeviceToken } from "./hash-token";
import {
  knotsToMps,
  optionalNumber,
  parseOsmandTimestamp,
  type OsmandInput,
} from "./osmand";

@Injectable()
export class TrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async ingestOsmand(input: OsmandInput) {
    const token = input.id?.trim();
    if (!token) {
      throw new UnauthorizedException("Nedostaje token uređaja");
    }

    const latitude = Number(input.lat);
    const longitude = Number(input.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new BadRequestException("Koordinate nisu brojevi");
    }
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new BadRequestException("Koordinate su van raspona");
    }

    const recordedAt = parseOsmandTimestamp(input.timestamp, new Date());
    if (!recordedAt) {
      throw new BadRequestException("timestamp nije važeći");
    }

    const device = await this.prisma.device.findUnique({
      where: { tokenHash: hashDeviceToken(token) },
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

    const speedMps = knotsToMps(input.speed);
    const heading = optionalNumber(input.bearing);
    const accuracyM = optionalNumber(input.accuracy);

    try {
      const position = await this.prisma.position.create({
        data: {
          busId: device.busId,
          deviceId: device.id,
          latitude,
          longitude,
          accuracyM,
          speedMps,
          heading,
          recordedAt,
          source: "device",
        },
      });
      await this.prisma.device.update({
        where: { id: device.id },
        data: { lastSeenAt: recordedAt },
      });
      return { accepted: true, duplicate: false, id: position.id };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { accepted: true, duplicate: true };
      }
      throw error;
    }
  }

  async latest() {
    const position = await this.prisma.position.findFirst({
      orderBy: { recordedAt: "desc" },
      include: { bus: true, device: true },
    });
    if (!position) {
      return null;
    }
    return {
      busCode: position.bus.code,
      deviceName: position.device.name,
      latitude: Number(position.latitude),
      longitude: Number(position.longitude),
      recordedAt: position.recordedAt.toISOString(),
      receivedAt: position.receivedAt.toISOString(),
      source: position.source,
    };
  }
}
