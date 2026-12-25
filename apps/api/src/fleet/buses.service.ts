import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export type BusWrite = {
  code?: string;
  plate?: string;
  capacity?: number | string;
  active?: boolean;
  notes?: string | null;
};

const busSelect = {
  id: true,
  code: true,
  plate: true,
  capacity: true,
  active: true,
  notes: true,
} as const;

@Injectable()
export class BusesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.bus.findMany({
      orderBy: { code: "asc" },
      select: busSelect,
    });
  }

  async get(id: string) {
    const bus = await this.prisma.bus.findUnique({
      where: { id },
      select: busSelect,
    });
    if (!bus) {
      throw new NotFoundException("Autobus nije pronađen");
    }
    return bus;
  }

  async create(input: BusWrite) {
    const data = this.parseCreate(input);
    try {
      return await this.prisma.bus.create({
        data,
        select: busSelect,
      });
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async update(id: string, input: BusWrite) {
    await this.get(id);
    const data = this.parseUpdate(input);
    try {
      return await this.prisma.bus.update({
        where: { id },
        data,
        select: busSelect,
      });
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async remove(id: string) {
    const bus = await this.prisma.bus.findUnique({
      where: { id },
      include: {
        _count: {
          select: { devices: true, assignments: true, positions: true },
        },
      },
    });
    if (!bus) {
      throw new NotFoundException("Autobus nije pronađen");
    }
    if (
      bus._count.devices > 0 ||
      bus._count.assignments > 0 ||
      bus._count.positions > 0
    ) {
      throw new ConflictException(
        "Autobus se ne može obrisati jer ima uređaje, dodjele ili mjerenja",
      );
    }
    await this.prisma.bus.delete({ where: { id } });
    return { ok: true };
  }

  private parseCreate(input: BusWrite) {
    const parsed = this.parseUpdate(input);
    if (!parsed.code) {
      throw new BadRequestException("Šifra autobusa je obavezna");
    }
    if (!parsed.plate) {
      throw new BadRequestException("Tablica autobusa je obavezna");
    }
    if (parsed.capacity === undefined) {
      throw new BadRequestException("Kapacitet je obavezan");
    }
    return {
      code: parsed.code,
      plate: parsed.plate,
      capacity: parsed.capacity,
      active: parsed.active ?? true,
      notes: parsed.notes ?? null,
    };
  }

  private parseUpdate(input: BusWrite) {
    const code = input.code?.trim();
    const plate = input.plate?.trim();
    const notes =
      input.notes === undefined
        ? undefined
        : input.notes === null
          ? null
          : input.notes.trim() || null;
    const capacity =
      input.capacity === undefined || input.capacity === ""
        ? undefined
        : Number(input.capacity);

    if (input.code !== undefined && !code) {
      throw new BadRequestException("Šifra autobusa je obavezna");
    }
    if (input.plate !== undefined && !plate) {
      throw new BadRequestException("Tablica autobusa je obavezna");
    }
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) {
      throw new BadRequestException("Kapacitet mora biti cijeli broj veći od nule");
    }

    return {
      ...(code ? { code } : {}),
      ...(plate ? { plate } : {}),
      ...(capacity !== undefined ? { capacity } : {}),
      ...(input.active !== undefined ? { active: Boolean(input.active) } : {}),
      ...(notes !== undefined ? { notes } : {}),
    };
  }

  private rethrowWrite(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictException("Šifra ili tablica već postoji");
    }
    throw error;
  }
}
