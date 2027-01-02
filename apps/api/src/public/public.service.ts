import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  formatServiceDate,
  isServiceDate,
  serviceDateValue,
} from "../schedule/timezone";
import {
  toPublicActiveBus,
  toPublicDeparture,
  toPublicLine,
  toPublicStop,
} from "./public-dto";

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  async listLines() {
    const lines = await this.prisma.line.findMany({
      where: { active: true },
      orderBy: { code: "asc" },
      include: {
        directions: {
          where: { active: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        },
      },
    });
    return lines.map((line) => toPublicLine(line));
  }

  async listStops() {
    const stops = await this.prisma.stop.findMany({
      orderBy: { code: "asc" },
    });
    return stops.map((stop) =>
      toPublicStop({
        id: stop.id,
        code: stop.code,
        name: stop.name,
        latitude: Number(stop.latitude),
        longitude: Number(stop.longitude),
      }),
    );
  }

  async listActiveBuses() {
    const trips = await this.prisma.trip.findMany({
      where: { status: "active" },
      orderBy: { startedAt: "asc" },
      include: {
        plannedDeparture: {
          select: {
            direction: {
              select: {
                line: { select: { code: true, name: true } },
              },
            },
            assignment: {
              select: {
                bus: { select: { code: true } },
              },
            },
          },
        },
        positions: {
          orderBy: { recordedAt: "desc" },
          take: 1,
          select: {
            latitude: true,
            longitude: true,
            recordedAt: true,
            source: true,
          },
        },
      },
    });

    return trips.flatMap((trip) => {
      const assignment = trip.plannedDeparture.assignment;
      if (!assignment) {
        return [];
      }
      const latest = trip.positions[0];
      return [
        toPublicActiveBus({
          busCode: assignment.bus.code,
          lineCode: trip.plannedDeparture.direction.line.code,
          lineName: trip.plannedDeparture.direction.line.name,
          latitude: latest ? Number(latest.latitude) : null,
          longitude: latest ? Number(latest.longitude) : null,
          recordedAt: latest ? latest.recordedAt.toISOString() : null,
          source: latest ? latest.source : null,
        }),
      ];
    });
  }

  async listDepartures(query: {
    date?: string;
    lineId?: string;
    stopId?: string;
  }) {
    const date = query.date?.trim() ?? "";
    if (!date) {
      throw new BadRequestException("Datum je obavezan");
    }
    if (!isServiceDate(date)) {
      throw new BadRequestException("Datum mora biti YYYY-MM-DD");
    }
    const lineId = query.lineId?.trim() || undefined;
    const stopId = query.stopId?.trim() || undefined;

    const departures = await this.prisma.plannedDeparture.findMany({
      where: {
        serviceDate: serviceDateValue(date),
        status: { not: "cancelled" },
        direction: {
          active: true,
          line: {
            active: true,
            ...(lineId ? { id: lineId } : {}),
          },
          ...(stopId ? { stops: { some: { stopId } } } : {}),
        },
      },
      orderBy: { plannedStart: "asc" },
      include: {
        direction: {
          select: {
            id: true,
            name: true,
            line: { select: { id: true, code: true, name: true } },
          },
        },
        stopTimes: {
          orderBy: { directionStop: { sequence: "asc" } },
          include: {
            directionStop: {
              select: {
                sequence: true,
                stop: { select: { id: true, code: true, name: true } },
              },
            },
          },
        },
      },
    });

    return departures.map((departure) =>
      toPublicDeparture({
        id: departure.id,
        lineId: departure.direction.line.id,
        lineCode: departure.direction.line.code,
        lineName: departure.direction.line.name,
        directionId: departure.direction.id,
        directionName: departure.direction.name,
        serviceDate: formatServiceDate(departure.serviceDate),
        plannedStart: departure.plannedStart.toISOString(),
        plannedEnd: departure.plannedEnd.toISOString(),
        stopTimes: departure.stopTimes.map((item) => ({
          sequence: item.directionStop.sequence,
          stopId: item.directionStop.stop.id,
          code: item.directionStop.stop.code,
          name: item.directionStop.stop.name,
          plannedTime: item.plannedTime.toISOString(),
        })),
      }),
    );
  }
}
