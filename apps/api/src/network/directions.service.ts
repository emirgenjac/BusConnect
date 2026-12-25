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
