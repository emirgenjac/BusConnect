import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { PositionSource, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { toPublicLatest } from "../public/public-dto";
import { hashDeviceToken } from "./hash-token";
import {
  knotsToMps,
  optionalNumber,
  parseOsmandTimestamp,
  type OsmandInput,
} from "./osmand";

export type JsonPositionInput = {
  id?: string;
  token?: string;
  lat?: number | string;
  lon?: number | string;
  timestamp?: string | number;
  speedMps?: number | string;
  heading?: number | string;
  accuracy?: number | string;
};

type PositionWrite = {
  token: string;
  latitude: number;
  longitude: number;
  recordedAt: Date;
  speedMps: number | null;
  heading: number | null;
  accuracyM: number | null;
  source: PositionSource;
};

@Injectable()
export class TrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async ingestOsmand(input: OsmandInput) {
    const token = input.id?.trim();
    if (!token) {
      throw new UnauthorizedException("Nedostaje token uređaja");
    }

    const recordedAt = parseOsmandTimestamp(input.timestamp, new Date());
    if (!recordedAt) {
      throw new BadRequestException("timestamp nije važeći");
    }

    return this.writePosition({
      token,
      latitude: Number(input.lat),
      longitude: Number(input.lon),
      recordedAt,
      speedMps: knotsToMps(input.speed),
      heading: optionalNumber(input.bearing),
      accuracyM: optionalNumber(input.accuracy),
      source: "device",
    });
  }

  async ingestSimulator(input: JsonPositionInput) {
    const token = (input.id ?? input.token)?.toString().trim();
    if (!token) {
      throw new UnauthorizedException("Nedostaje token uređaja");
    }

    const recordedAt = parseOsmandTimestamp(
      input.timestamp === undefined ? undefined : String(input.timestamp),
      new Date(),
    );
    if (!recordedAt) {
      throw new BadRequestException("timestamp nije važeći");
    }

    return this.writePosition({
      token,
      latitude: Number(input.lat),
      longitude: Number(input.lon),
      recordedAt,
      speedMps: optionalNumber(
        input.speedMps === undefined ? undefined : String(input.speedMps),
      ),
      heading: optionalNumber(
        input.heading === undefined ? undefined : String(input.heading),
      ),
      accuracyM: optionalNumber(
        input.accuracy === undefined ? undefined : String(input.accuracy),
      ),
      source: "simulator",
    });
  }

  private async writePosition(input: PositionWrite) {
    if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
      throw new BadRequestException("Koordinate nisu brojevi");
    }
    if (
      input.latitude < -90 ||
      input.latitude > 90 ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      throw new BadRequestException("Koordinate su van raspona");
    }

    const device = await this.prisma.device.findUnique({
      where: { tokenHash: hashDeviceToken(input.token) },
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

    const trip = await this.prisma.trip.findFirst({
      where: {
        status: "active",
        plannedDeparture: { assignment: { busId: device.busId } },
      },
      select: { id: true },
    });
    if (!trip) {
      throw new UnprocessableEntityException({
        code: "NO_ACTIVE_TRIP",
        message: "Nema aktivne vožnje za autobus uređaja",
      });
    }

    try {
      const position = await this.prisma.position.create({
        data: {
          tripId: trip.id,
          busId: device.busId,
          deviceId: device.id,
          latitude: input.latitude,
          longitude: input.longitude,
          accuracyM: input.accuracyM,
          speedMps: input.speedMps,
          heading: input.heading,
          recordedAt: input.recordedAt,
          source: input.source,
        },
      });
      await this.prisma.device.update({
        where: { id: device.id },
        data: { lastSeenAt: input.recordedAt },
      });
      return { accepted: true, duplicate: false, id: position.id, source: position.source };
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
      include: { bus: true },
    });
    if (!position) {
      return null;
    }
    return toPublicLatest({
      busCode: position.bus.code,
      latitude: Number(position.latitude),
      longitude: Number(position.longitude),
      recordedAt: position.recordedAt.toISOString(),
      receivedAt: position.receivedAt.toISOString(),
      source: position.source,
    });
  }
}
