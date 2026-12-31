import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

type Tx = Pick<PrismaService, "$queryRaw">;
import {
  formatServiceDate,
  isServiceDate,
  parsePlanInstant,
  serviceDateValue,
} from "./timezone";

export type DepartureWrite = {
  directionId?: string;
  serviceDate?: string;
  plannedStart?: string;
  plannedEnd?: string;
};

export type StopTimesWrite = {
  stopTimes?: unknown;
};

export type AssignmentWrite = {
  busId?: string;
  driverId?: string;
};

const departureInclude = {
  direction: {
    select: {
      id: true,
      name: true,
      line: { select: { id: true, code: true, name: true } },
    },
  },
  stopTimes: {
    orderBy: { directionStop: { sequence: "asc" as const } },
    include: {
      directionStop: {
        select: {
          id: true,
          sequence: true,
          stop: { select: { id: true, code: true, name: true } },
        },
      },
    },
  },
  assignment: {
    select: {
      id: true,
      assignedAt: true,
      bus: { select: { id: true, code: true, plate: true } },
      driver: {
        select: {
          id: true,
          code: true,
          user: { select: { name: true } },
        },
      },
    },
  },
  trip: {
    select: {
      id: true,
      status: true,
      startedAt: true,
      endedAt: true,
      departureDelaySeconds: true,
    },
  },
} as const;

@Injectable()
export class DeparturesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(date?: string) {
    if (date && !isServiceDate(date)) {
      throw new BadRequestException("Datum mora biti YYYY-MM-DD");
    }
    const departures = await this.prisma.plannedDeparture.findMany({
      where: date ? { serviceDate: serviceDateValue(date) } : undefined,
      orderBy: { plannedStart: "asc" },
      include: departureInclude,
    });
    return departures.map((departure) => this.toPublic(departure));
  }

  async get(id: string) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: departureInclude,
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    return this.toPublic(departure);
  }

  async create(input: DepartureWrite) {
    const data = await this.parseCreate(input);
    const departure = await this.prisma.plannedDeparture.create({
      data,
      include: departureInclude,
    });
    return this.toPublic(departure);
  }

  async update(id: string, input: DepartureWrite) {
    const existing = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: { _count: { select: { stopTimes: true } } },
    });
    if (!existing) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (existing.status === "cancelled") {
      throw new ConflictException("Otkazan polazak se ne može mijenjati");
    }
    const data = await this.parseUpdate(input, existing);
    if (
      data.directionId &&
      data.directionId !== existing.directionId &&
      existing._count.stopTimes > 0
    ) {
      throw new ConflictException(
        "Smjer se ne može mijenjati dok polazak ima vremena po stajalištu",
      );
    }
    const departure = await this.prisma.plannedDeparture.update({
      where: { id },
      data,
      include: departureInclude,
    });
    if (data.plannedStart || data.plannedEnd || data.serviceDate) {
      await this.ensureExistingTimesFit(departure);
    }
    return this.get(id);
  }

  async listStopTimes(id: string) {
    const departure = await this.get(id);
    return {
      departureId: departure.id,
      stopTimes: departure.stopTimes,
    };
  }

  async replaceStopTimes(id: string, input: StopTimesWrite) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (departure.status === "cancelled") {
      throw new ConflictException("Otkazan polazak se ne može mijenjati");
    }
    const directionStops = await this.prisma.directionStop.findMany({
      where: { directionId: departure.directionId },
      orderBy: { sequence: "asc" },
    });
    const times = this.parseStopTimes(
      input.stopTimes,
      formatServiceDate(departure.serviceDate),
    );
    this.ensureCompleteTimes(directionStops, times, departure);

    await this.prisma.$transaction(async (tx) => {
      await tx.plannedStopTime.deleteMany({ where: { plannedDepartureId: id } });
      if (times.length > 0) {
        await tx.plannedStopTime.createMany({
          data: times.map((item) => ({
            plannedDepartureId: id,
            directionStopId: item.directionStopId,
            plannedTime: item.plannedTime,
          })),
        });
      }
    });

    return this.listStopTimes(id);
  }

  async assign(id: string, input: AssignmentWrite, assignedById: string) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: {
        assignment: { select: { id: true } },
        trip: { select: { id: true } },
      },
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (departure.status === "cancelled") {
      throw new ConflictException("Otkazan polazak ne prima dodjelu");
    }
    if (departure.assignment) {
      throw new ConflictException("Polazak već ima dodjelu");
    }
    const busId = input.busId?.trim();
    const driverId = input.driverId?.trim();
    if (!busId) {
      throw new BadRequestException("Autobus je obavezan");
    }
    if (!driverId) {
      throw new BadRequestException("Vozač je obavezan");
    }
    const bus = await this.prisma.bus.findUnique({ where: { id: busId } });
    if (!bus) {
      throw new NotFoundException("Autobus nije pronađen");
    }
    if (!bus.active) {
      throw new BadRequestException("Autobus nije aktivan");
    }
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
    });
    if (!driver) {
      throw new NotFoundException("Vozač nije pronađen");
    }
    if (!driver.active) {
      throw new BadRequestException("Vozač nije aktivan");
    }

    await this.prisma.$transaction(async (tx) => {
      await this.lockAssignmentRows(tx, busId, driverId);
      const overlap = await this.findOverlap(tx, {
        departureId: id,
        busId,
        driverId,
        plannedStart: departure.plannedStart,
        plannedEnd: departure.plannedEnd,
      });
      if (overlap) {
        throw new ConflictException({
          message:
            overlap === "bus" ? "Preklop: isti autobus" : "Preklop: isti vozač",
          error: "OVERLAP",
          resource: overlap,
        });
      }
      await tx.assignment.create({
        data: {
          plannedDepartureId: id,
          busId,
          driverId,
          assignedById,
        },
      });
      if (!departure.trip) {
        await tx.trip.create({
          data: { plannedDepartureId: id, status: "scheduled" },
        });
      }
    });

    return this.get(id);
  }

  async cancel(id: string) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: { trip: { select: { id: true, status: true } } },
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (departure.status === "cancelled") {
      throw new ConflictException("Polazak je već otkazan");
    }
    if (departure.trip && departure.trip.status !== "scheduled") {
      throw new ConflictException(
        "Otkaz je dozvoljen samo dok vožnja nije počela",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.plannedDeparture.update({
        where: { id },
        data: { status: "cancelled" },
      });
      if (departure.trip) {
        await tx.trip.update({
          where: { id: departure.trip.id },
          data: { status: "cancelled" },
        });
      }
    });

    return this.get(id);
  }

  async listForDriver(userId: string, date?: string) {
    const driver = await this.requireDriver(userId);
    if (date && !isServiceDate(date)) {
      throw new BadRequestException("Datum mora biti YYYY-MM-DD");
    }
    const departures = await this.prisma.plannedDeparture.findMany({
      where: {
        assignment: { driverId: driver.id },
        ...(date ? { serviceDate: serviceDateValue(date) } : {}),
      },
      orderBy: { plannedStart: "asc" },
      include: departureInclude,
    });
    return departures.map((departure) => this.toPublic(departure));
  }

  async getForDriver(userId: string, id: string) {
    const driver = await this.requireDriver(userId);
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: departureInclude,
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (!departure.assignment || departure.assignment.driver.id !== driver.id) {
      throw new ForbiddenException("Nemate pravo pristupa");
    }
    return this.toPublic(departure);
  }

  async startTrip(userId: string, tripId: string) {
    const driver = await this.requireDriver(userId);
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        plannedDeparture: {
          select: {
            id: true,
            status: true,
            plannedStart: true,
            assignment: { select: { busId: true, driverId: true } },
          },
        },
      },
    });
    if (!trip) {
      throw new NotFoundException("Vožnja nije pronađena");
    }
    const assignment = trip.plannedDeparture.assignment;
    if (!assignment || assignment.driverId !== driver.id) {
      throw new ForbiddenException("Nemate pravo pristupa");
    }
    if (
      trip.plannedDeparture.status === "cancelled" ||
      trip.status === "cancelled"
    ) {
      throw new ConflictException("Otkazana vožnja se ne može pokrenuti");
    }
    if (trip.status !== "scheduled") {
      throw new ConflictException(
        "Vožnja se može pokrenuti samo iz statusa scheduled",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.lockAssignmentRows(tx, assignment.busId, assignment.driverId);
      const current = await tx.trip.findUnique({
        where: { id: tripId },
        include: {
          plannedDeparture: { select: { status: true, plannedStart: true } },
        },
      });
      if (!current) {
        throw new NotFoundException("Vožnja nije pronađena");
      }
      if (
        current.plannedDeparture.status === "cancelled" ||
        current.status === "cancelled"
      ) {
        throw new ConflictException("Otkazana vožnja se ne može pokrenuti");
      }
      if (current.status !== "scheduled") {
        throw new ConflictException(
          "Vožnja se može pokrenuti samo iz statusa scheduled",
        );
      }
      const active = await this.findActiveConflict(tx, {
        tripId,
        busId: assignment.busId,
        driverId: assignment.driverId,
      });
      if (active === "bus") {
        throw new ConflictException("Autobus već ima aktivnu vožnju");
      }
      if (active === "driver") {
        throw new ConflictException("Vozač već ima aktivnu vožnju");
      }
      const startedAt = new Date();
      const delaySeconds = Math.round(
        (startedAt.getTime() - current.plannedDeparture.plannedStart.getTime()) /
          1000,
      );
      await tx.trip.update({
        where: { id: tripId },
        data: {
          status: "active",
          startedAt,
          departureDelaySeconds: delaySeconds,
        },
      });
    });

    return this.getForDriver(userId, trip.plannedDeparture.id);
  }

  async finishTrip(userId: string, tripId: string) {
    const driver = await this.requireDriver(userId);
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        plannedDeparture: {
          select: {
            id: true,
            assignment: { select: { busId: true, driverId: true } },
          },
        },
      },
    });
    if (!trip) {
      throw new NotFoundException("Vožnja nije pronađena");
    }
    const assignment = trip.plannedDeparture.assignment;
    if (!assignment || assignment.driverId !== driver.id) {
      throw new ForbiddenException("Nemate pravo pristupa");
    }
    if (trip.status !== "active") {
      throw new ConflictException(
        "Vožnja se može završiti samo iz statusa active",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.lockAssignmentRows(tx, assignment.busId, assignment.driverId);
      const current = await tx.trip.findUnique({ where: { id: tripId } });
      if (!current) {
        throw new NotFoundException("Vožnja nije pronađena");
      }
      if (current.status !== "active") {
        throw new ConflictException(
          "Vožnja se može završiti samo iz statusa active",
        );
      }
      await tx.trip.update({
        where: { id: tripId },
        data: {
          status: "completed",
          endedAt: new Date(),
        },
      });
    });

    return this.getForDriver(userId, trip.plannedDeparture.id);
  }

  async remove(id: string) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: {
        assignment: { select: { id: true } },
        trip: { select: { id: true } },
      },
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (departure.assignment || departure.trip) {
      throw new ConflictException(
        "Polazak se ne može obrisati jer ima dodjelu ili vožnju",
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.plannedStopTime.deleteMany({ where: { plannedDepartureId: id } });
      await tx.plannedDeparture.delete({ where: { id } });
    });
    return { ok: true };
  }

  private async requireDriver(userId: string) {
    const driver = await this.prisma.driver.findUnique({
      where: { userId },
    });
    if (!driver || !driver.active) {
      throw new ForbiddenException("Nemate pravo pristupa");
    }
    return driver;
  }

  private async parseCreate(input: DepartureWrite) {
    const parsed = await this.parseUpdate(input);
    if (!parsed.directionId) {
      throw new BadRequestException("Smjer polaska je obavezan");
    }
    if (!parsed.serviceDate) {
      throw new BadRequestException("Datum polaska je obavezan");
    }
    if (!parsed.plannedStart) {
      throw new BadRequestException("Početak polaska je obavezan");
    }
    if (!parsed.plannedEnd) {
      throw new BadRequestException("Kraj polaska je obavezan");
    }
    this.ensureInterval(parsed.plannedStart, parsed.plannedEnd);
    return {
      directionId: parsed.directionId,
      serviceDate: parsed.serviceDate,
      plannedStart: parsed.plannedStart,
      plannedEnd: parsed.plannedEnd,
      status: "scheduled" as const,
    };
  }

  private async parseUpdate(
    input: DepartureWrite,
    existing?: {
      directionId: string;
      serviceDate: Date;
      plannedStart: Date;
      plannedEnd: Date;
    },
  ) {
    const directionId = input.directionId?.trim();
    const serviceDate = input.serviceDate?.trim();
    if (input.directionId !== undefined && !directionId) {
      throw new BadRequestException("Smjer polaska je obavezan");
    }
    if (input.serviceDate !== undefined && !serviceDate) {
      throw new BadRequestException("Datum polaska je obavezan");
    }
    if (serviceDate && !isServiceDate(serviceDate)) {
      throw new BadRequestException("Datum mora biti YYYY-MM-DD");
    }
    if (directionId) {
      const direction = await this.prisma.direction.findUnique({
        where: { id: directionId },
      });
      if (!direction) {
        throw new NotFoundException("Smjer nije pronađen");
      }
    }

    const dateForTimes =
      serviceDate ??
      (existing ? formatServiceDate(existing.serviceDate) : undefined);
    const plannedStart =
      input.plannedStart === undefined
        ? undefined
        : this.parseInstant(dateForTimes, input.plannedStart, "Početak");
    const plannedEnd =
      input.plannedEnd === undefined
        ? undefined
        : this.parseInstant(dateForTimes, input.plannedEnd, "Kraj");

    const nextStart = plannedStart ?? existing?.plannedStart;
    const nextEnd = plannedEnd ?? existing?.plannedEnd;
    if (nextStart && nextEnd) {
      this.ensureInterval(nextStart, nextEnd);
    }

    return {
      ...(directionId ? { directionId } : {}),
      ...(serviceDate ? { serviceDate: serviceDateValue(serviceDate) } : {}),
      ...(plannedStart ? { plannedStart } : {}),
      ...(plannedEnd ? { plannedEnd } : {}),
    };
  }

  private parseInstant(
    serviceDate: string | undefined,
    value: string,
    label: string,
  ) {
    if (!value.trim()) {
      throw new BadRequestException(`${label} polaska je obavezan`);
    }
    if (!serviceDate) {
      throw new BadRequestException("Datum polaska je obavezan");
    }
    const instant = parsePlanInstant(serviceDate, value);
    if (!instant) {
      throw new BadRequestException(`${label} nije ispravno vrijeme`);
    }
    return instant;
  }

  private async lockAssignmentRows(
    tx: Tx,
    busId: string,
    driverId: string,
  ) {
    const locks = [
      { table: "buses" as const, id: busId },
      { table: "drivers" as const, id: driverId },
    ].sort((left, right) => left.id.localeCompare(right.id));
    for (const lock of locks) {
      if (lock.table === "buses") {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM buses WHERE id = ${lock.id}::uuid FOR UPDATE`,
        );
      } else {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM drivers WHERE id = ${lock.id}::uuid FOR UPDATE`,
        );
      }
    }
  }

  private async findOverlap(
    tx: Tx,
    input: {
      departureId: string;
      busId: string;
      driverId: string;
      plannedStart: Date;
      plannedEnd: Date;
    },
  ) {
    const rows = await tx.$queryRaw<{ bus_id: string; driver_id: string }[]>(
      Prisma.sql`SELECT a.bus_id::text AS bus_id, a.driver_id::text AS driver_id
       FROM assignments a
       JOIN planned_departures d ON d.id = a.planned_departure_id
       LEFT JOIN trips t ON t.planned_departure_id = d.id
       WHERE d.id <> ${input.departureId}::uuid
         AND d.status <> 'cancelled'
         AND (t.status IS NULL OR t.status <> 'cancelled')
         AND (a.bus_id = ${input.busId}::uuid OR a.driver_id = ${input.driverId}::uuid)
         AND d.planned_start < ${input.plannedEnd}
         AND ${input.plannedStart} < d.planned_end`,
    );
    if (rows.some((row) => row.bus_id === input.busId)) {
      return "bus" as const;
    }
    if (rows.some((row) => row.driver_id === input.driverId)) {
      return "driver" as const;
    }
    return null;
  }

  private async findActiveConflict(
    tx: Tx,
    input: { tripId: string; busId: string; driverId: string },
  ) {
    const rows = await tx.$queryRaw<{ bus_id: string; driver_id: string }[]>(
      Prisma.sql`SELECT a.bus_id::text AS bus_id, a.driver_id::text AS driver_id
       FROM trips t
       JOIN assignments a ON a.planned_departure_id = t.planned_departure_id
       WHERE t.status = 'active'
         AND t.id <> ${input.tripId}::uuid
         AND (a.bus_id = ${input.busId}::uuid OR a.driver_id = ${input.driverId}::uuid)`,
    );
    if (rows.some((row) => row.bus_id === input.busId)) {
      return "bus" as const;
    }
    if (rows.some((row) => row.driver_id === input.driverId)) {
      return "driver" as const;
    }
    return null;
  }

  private ensureInterval(start: Date, end: Date) {
    if (!(end.getTime() > start.getTime())) {
      throw new BadRequestException("Kraj mora biti poslije početka");
    }
  }

  private parseStopTimes(value: unknown, serviceDate: string) {
    if (!Array.isArray(value)) {
      throw new BadRequestException("Vremena po stajalištu moraju biti lista");
    }
    return value.map((item) => {
      if (!item || typeof item !== "object") {
        throw new BadRequestException("Svako vrijeme mora imati stajalište smjera");
      }
      const row = item as { directionStopId?: unknown; plannedTime?: unknown };
      const directionStopId =
        typeof row.directionStopId === "string" ? row.directionStopId.trim() : "";
      const plannedTime =
        typeof row.plannedTime === "string" ? row.plannedTime.trim() : "";
      if (!directionStopId) {
        throw new BadRequestException("Svako vrijeme mora imati stajalište smjera");
      }
      if (!plannedTime) {
        throw new BadRequestException("Vrijeme stajališta je obavezno");
      }
      const instant = parsePlanInstant(serviceDate, plannedTime);
      if (!instant) {
        throw new BadRequestException("Vrijeme stajališta nije ispravno");
      }
      return { directionStopId, plannedTime: instant };
    });
  }

  private ensureCompleteTimes(
    directionStops: { id: string; sequence: number }[],
    times: { directionStopId: string; plannedTime: Date }[],
    departure: { plannedStart: Date; plannedEnd: Date },
  ) {
    if (times.length !== directionStops.length) {
      throw new BadRequestException(
        "Svako stajalište smjera mora imati jedno vrijeme",
      );
    }
    const byStop = new Map(times.map((item) => [item.directionStopId, item]));
    if (byStop.size !== times.length) {
      throw new ConflictException("Stajalište smjera ne smije imati dva vremena");
    }
    let previous: Date | null = null;
    for (const [index, stop] of directionStops.entries()) {
      const item = byStop.get(stop.id);
      if (!item) {
        throw new BadRequestException(
          "Svako stajalište smjera mora imati jedno vrijeme",
        );
      }
      if (index === 0 && item.plannedTime.getTime() !== departure.plannedStart.getTime()) {
        throw new BadRequestException(
          "Vrijeme prvog stajališta mora biti jednako početku polaska",
        );
      }
      if (
        item.plannedTime.getTime() < departure.plannedStart.getTime() ||
        item.plannedTime.getTime() > departure.plannedEnd.getTime()
      ) {
        throw new BadRequestException(
          "Vrijeme stajališta mora biti unutar intervala polaska",
        );
      }
      if (previous && item.plannedTime.getTime() < previous.getTime()) {
        throw new BadRequestException(
          "Vremena stajališta moraju ići redom, bez vraćanja unazad",
        );
      }
      previous = item.plannedTime;
    }
  }

  private async ensureExistingTimesFit(departure: {
    id: string;
    plannedStart: Date;
    plannedEnd: Date;
    stopTimes: { plannedTime: Date; directionStop: { sequence: number } }[];
  }) {
    if (departure.stopTimes.length === 0) {
      return;
    }
    const first = departure.stopTimes[0];
    if (first.plannedTime.getTime() !== departure.plannedStart.getTime()) {
      throw new BadRequestException(
        "Vrijeme prvog stajališta mora biti jednako početku polaska",
      );
    }
    for (const item of departure.stopTimes) {
      if (
        item.plannedTime.getTime() < departure.plannedStart.getTime() ||
        item.plannedTime.getTime() > departure.plannedEnd.getTime()
      ) {
        throw new BadRequestException(
          "Vrijeme stajališta mora biti unutar intervala polaska",
        );
      }
    }
  }

  private toPublic(departure: {
    id: string;
    directionId: string;
    serviceDate: Date;
    plannedStart: Date;
    plannedEnd: Date;
    status: string;
    direction: {
      id: string;
      name: string;
      line: { id: string; code: string; name: string };
    };
    stopTimes: {
      id: string;
      plannedTime: Date;
      directionStop: {
        id: string;
        sequence: number;
        stop: { id: string; code: string; name: string };
      };
    }[];
    assignment: {
      id: string;
      assignedAt: Date;
      bus: { id: string; code: string; plate: string };
      driver: { id: string; code: string; user: { name: string } };
    } | null;
    trip: {
      id: string;
      status: string;
      startedAt: Date | null;
      endedAt: Date | null;
      departureDelaySeconds: number | null;
    } | null;
  }) {
    return {
      id: departure.id,
      directionId: departure.directionId,
      directionName: departure.direction.name,
      lineId: departure.direction.line.id,
      lineCode: departure.direction.line.code,
      lineName: departure.direction.line.name,
      serviceDate: formatServiceDate(departure.serviceDate),
      plannedStart: departure.plannedStart.toISOString(),
      plannedEnd: departure.plannedEnd.toISOString(),
      status: departure.status,
      stopTimes: departure.stopTimes.map((item) => ({
        id: item.id,
        directionStopId: item.directionStop.id,
        sequence: item.directionStop.sequence,
        stopId: item.directionStop.stop.id,
        code: item.directionStop.stop.code,
        name: item.directionStop.stop.name,
        plannedTime: item.plannedTime.toISOString(),
      })),
      assignment: departure.assignment
        ? {
            id: departure.assignment.id,
            assignedAt: departure.assignment.assignedAt.toISOString(),
            busId: departure.assignment.bus.id,
            busCode: departure.assignment.bus.code,
            busPlate: departure.assignment.bus.plate,
            driverId: departure.assignment.driver.id,
            driverCode: departure.assignment.driver.code,
            driverName: departure.assignment.driver.user.name,
          }
        : null,
      trip: departure.trip
        ? {
            id: departure.trip.id,
            status: departure.trip.status,
            startedAt: departure.trip.startedAt?.toISOString() ?? null,
            endedAt: departure.trip.endedAt?.toISOString() ?? null,
            departureDelaySeconds: departure.trip.departureDelaySeconds,
          }
        : null,
    };
  }
}
