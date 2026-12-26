import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export type DirectionWrite = {
  lineId?: string;
  name?: string;
  active?: boolean;
};

export type DirectionStopsWrite = {
  stopIds?: unknown;
};

const directionInclude = {
  line: {
    select: { id: true, code: true, name: true },
  },
  _count: {
    select: { stops: true, departures: true },
  },
} as const;

@Injectable()
export class DirectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(lineId?: string) {
    const directions = await this.prisma.direction.findMany({
      where: lineId ? { lineId } : undefined,
      orderBy: [{ line: { code: "asc" } }, { name: "asc" }],
      include: directionInclude,
    });
    return directions.map((direction) => this.toPublic(direction));
  }

  async get(id: string) {
    const direction = await this.prisma.direction.findUnique({
      where: { id },
      include: directionInclude,
    });
    if (!direction) {
      throw new NotFoundException("Smjer nije pronađen");
    }
    return this.toPublic(direction);
  }

  async create(input: DirectionWrite) {
    const data = await this.parseCreate(input);
    await this.ensureUniqueName(data.lineId, data.name);
    const direction = await this.prisma.direction.create({
      data,
      include: directionInclude,
    });
    return this.toPublic(direction);
  }

  async update(id: string, input: DirectionWrite) {
    const existing = await this.prisma.direction.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Smjer nije pronađen");
    }
    const data = await this.parseUpdate(input);
    const lineId = data.lineId ?? existing.lineId;
    const name = data.name ?? existing.name;
    await this.ensureUniqueName(lineId, name, id);
    const direction = await this.prisma.direction.update({
      where: { id },
      data,
      include: directionInclude,
    });
    return this.toPublic(direction);
  }

  async listStops(id: string) {
    await this.ensureDirection(id);
    return this.publicStops(id);
  }

  async replaceStops(id: string, input: DirectionStopsWrite) {
    await this.ensureDirection(id);
    const stopIds = this.parseStopIds(input.stopIds);
    await this.ensureStopsExist(stopIds);

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.directionStop.findMany({
        where: { directionId: id },
        include: { _count: { select: { stopTimes: true } } },
      });
      const keep = new Set(stopIds);
      const removing = existing.filter((row) => !keep.has(row.stopId));
      if (removing.some((row) => row._count.stopTimes > 0)) {
        throw new ConflictException(
          "Stajalište se ne može skinuti sa smjera jer ima planirana vremena",
        );
      }
      if (removing.length > 0) {
        await tx.directionStop.deleteMany({
          where: { id: { in: removing.map((row) => row.id) } },
        });
      }

      const remaining = existing.filter((row) => keep.has(row.stopId));
      for (const [index, row] of remaining.entries()) {
        await tx.directionStop.update({
          where: { id: row.id },
          data: { sequence: -(index + 1) },
        });
      }

      const remainingByStop = new Map(
        remaining.map((row) => [row.stopId, row]),
      );
      for (const [index, stopId] of stopIds.entries()) {
        const sequence = index + 1;
        const current = remainingByStop.get(stopId);
        if (current) {
          await tx.directionStop.update({
            where: { id: current.id },
            data: { sequence },
          });
        } else {
          await tx.directionStop.create({
            data: { directionId: id, stopId, sequence },
          });
        }
      }
    });

    return this.publicStops(id);
  }

  async remove(id: string) {
    const direction = await this.prisma.direction.findUnique({
      where: { id },
      include: {
        _count: { select: { stops: true, departures: true } },
      },
    });
    if (!direction) {
      throw new NotFoundException("Smjer nije pronađen");
    }
    if (direction._count.stops > 0 || direction._count.departures > 0) {
      throw new ConflictException(
        "Smjer se ne može obrisati jer ima stajališta ili polaske",
      );
    }
    await this.prisma.direction.delete({ where: { id } });
    return { ok: true };
  }

  private async parseCreate(input: DirectionWrite) {
    const parsed = await this.parseUpdate(input);
    if (!parsed.lineId) {
      throw new BadRequestException("Linija smjera je obavezna");
    }
    if (!parsed.name) {
      throw new BadRequestException("Naziv smjera je obavezan");
    }
    return {
      lineId: parsed.lineId,
      name: parsed.name,
      active: parsed.active ?? true,
    };
  }

  private async parseUpdate(input: DirectionWrite) {
    const name = input.name?.trim();
    const lineId = input.lineId?.trim();
    if (input.name !== undefined && !name) {
      throw new BadRequestException("Naziv smjera je obavezan");
    }
    if (input.lineId !== undefined && !lineId) {
      throw new BadRequestException("Linija smjera je obavezna");
    }
    if (lineId) {
      const line = await this.prisma.line.findUnique({ where: { id: lineId } });
      if (!line) {
        throw new NotFoundException("Linija nije pronađena");
      }
    }
    return {
      ...(lineId ? { lineId } : {}),
      ...(name ? { name } : {}),
      ...(input.active !== undefined ? { active: Boolean(input.active) } : {}),
    };
  }

  private async ensureUniqueName(lineId: string, name: string, ignoreId?: string) {
    const existing = await this.prisma.direction.findFirst({
      where: {
        lineId,
        name,
        ...(ignoreId ? { id: { not: ignoreId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException("Smjer s tim nazivom već postoji na liniji");
    }
  }

  private async ensureDirection(id: string) {
    const direction = await this.prisma.direction.findUnique({ where: { id } });
    if (!direction) {
      throw new NotFoundException("Smjer nije pronađen");
    }
    return direction;
  }

  private parseStopIds(value: unknown) {
    if (!Array.isArray(value)) {
      throw new BadRequestException("Redoslijed stajališta mora biti lista");
    }
    const stopIds = value.map((item) =>
      typeof item === "string" ? item.trim() : "",
    );
    if (stopIds.some((stopId) => !stopId)) {
      throw new BadRequestException("Svako stajalište mora imati identifikator");
    }
    if (new Set(stopIds).size !== stopIds.length) {
      throw new ConflictException("Stajalište se na smjeru ne smije ponoviti");
    }
    return stopIds;
  }

  private async ensureStopsExist(stopIds: string[]) {
    if (stopIds.length === 0) {
      return;
    }
    const found = await this.prisma.stop.findMany({
      where: { id: { in: stopIds } },
      select: { id: true },
    });
    if (found.length !== stopIds.length) {
      throw new NotFoundException("Stajalište nije pronađeno");
    }
  }

  private async publicStops(directionId: string) {
    const rows = await this.prisma.directionStop.findMany({
      where: { directionId },
      orderBy: { sequence: "asc" },
      include: {
        stop: {
          select: {
            id: true,
            code: true,
            name: true,
            latitude: true,
            longitude: true,
          },
        },
      },
    });
    return {
      directionId,
      stops: rows.map((row) => ({
        id: row.id,
        stopId: row.stop.id,
        sequence: row.sequence,
        code: row.stop.code,
        name: row.stop.name,
        latitude: Number(row.stop.latitude),
        longitude: Number(row.stop.longitude),
      })),
    };
  }

  private toPublic(direction: {
    id: string;
    lineId: string;
    name: string;
    active: boolean;
    line: { id: string; code: string; name: string };
    _count: { stops: number; departures: number };
  }) {
    return {
      id: direction.id,
      lineId: direction.lineId,
      name: direction.name,
      active: direction.active,
      lineCode: direction.line.code,
      lineName: direction.line.name,
      stopCount: direction._count.stops,
      departureCount: direction._count.departures,
    };
  }
}
