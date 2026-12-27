import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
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

const departureInclude = {
  direction: {
    select: {
      id: true,
      name: true,
      line: { select: { id: true, code: true, name: true } },
    },
  },
  _count: {
    select: { stopTimes: true },
  },
  assignment: { select: { id: true } },
  trip: { select: { id: true } },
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
    });
    if (!existing) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    const data = await this.parseUpdate(input, existing);
    const departure = await this.prisma.plannedDeparture.update({
      where: { id },
      data,
      include: departureInclude,
    });
    return this.toPublic(departure);
  }

  async remove(id: string) {
    const departure = await this.prisma.plannedDeparture.findUnique({
      where: { id },
      include: {
        _count: { select: { stopTimes: true } },
        assignment: { select: { id: true } },
        trip: { select: { id: true } },
      },
    });
    if (!departure) {
      throw new NotFoundException("Polazak nije pronađen");
    }
    if (departure._count.stopTimes > 0 || departure.assignment || departure.trip) {
      throw new ConflictException(
        "Polazak se ne može obrisati jer ima vremena, dodjelu ili vožnju",
      );
    }
    await this.prisma.plannedDeparture.delete({ where: { id } });
    return { ok: true };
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

  private ensureInterval(start: Date, end: Date) {
    if (!(end.getTime() > start.getTime())) {
      throw new BadRequestException("Kraj mora biti poslije početka");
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
    };
  }
}
