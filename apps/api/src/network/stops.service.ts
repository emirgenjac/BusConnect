import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export type StopWrite = {
  code?: string;
  name?: string;
  latitude?: number | string;
  longitude?: number | string;
};

@Injectable()
export class StopsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const stops = await this.prisma.stop.findMany({
      orderBy: { code: "asc" },
    });
    return stops.map((stop) => this.toPublic(stop));
  }

  async get(id: string) {
    const stop = await this.prisma.stop.findUnique({ where: { id } });
    if (!stop) {
      throw new NotFoundException("Stajalište nije pronađeno");
    }
    return this.toPublic(stop);
  }

  async create(input: StopWrite) {
    const data = this.parseCreate(input);
    try {
      const stop = await this.prisma.stop.create({ data });
      return this.toPublic(stop);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async update(id: string, input: StopWrite) {
    await this.get(id);
    const data = this.parseUpdate(input);
    try {
      const stop = await this.prisma.stop.update({
        where: { id },
        data,
      });
      return this.toPublic(stop);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async remove(id: string) {
    const stop = await this.prisma.stop.findUnique({
      where: { id },
      include: { _count: { select: { directionStops: true } } },
    });
    if (!stop) {
      throw new NotFoundException("Stajalište nije pronađeno");
    }
    if (stop._count.directionStops > 0) {
      throw new ConflictException(
        "Stajalište se ne može obrisati jer je na smjeru",
      );
    }
    await this.prisma.stop.delete({ where: { id } });
    return { ok: true };
  }

  private parseCreate(input: StopWrite) {
    const parsed = this.parseUpdate(input);
    if (!parsed.code) {
      throw new BadRequestException("Šifra stajališta je obavezna");
    }
    if (!parsed.name) {
      throw new BadRequestException("Naziv stajališta je obavezan");
    }
    if (parsed.latitude === undefined) {
      throw new BadRequestException("Širina je obavezna");
    }
    if (parsed.longitude === undefined) {
      throw new BadRequestException("Dužina je obavezna");
    }
    return {
      code: parsed.code,
      name: parsed.name,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
    };
  }

  private parseUpdate(input: StopWrite) {
    const code = input.code?.trim();
    const name = input.name?.trim();
    const latitude =
      input.latitude === undefined || input.latitude === ""
        ? undefined
        : Number(input.latitude);
    const longitude =
      input.longitude === undefined || input.longitude === ""
        ? undefined
        : Number(input.longitude);

    if (input.code !== undefined && !code) {
      throw new BadRequestException("Šifra stajališta je obavezna");
    }
    if (input.name !== undefined && !name) {
      throw new BadRequestException("Naziv stajališta je obavezan");
    }
    if (latitude !== undefined && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      throw new BadRequestException("Širina mora biti između -90 i 90");
    }
    if (
      longitude !== undefined &&
      (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
      throw new BadRequestException("Dužina mora biti između -180 i 180");
    }

    return {
      ...(code ? { code } : {}),
      ...(name ? { name } : {}),
      ...(latitude !== undefined ? { latitude } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
    };
  }

  private toPublic(stop: {
    id: string;
    code: string;
    name: string;
    latitude: Prisma.Decimal;
    longitude: Prisma.Decimal;
  }) {
    return {
      id: stop.id,
      code: stop.code,
      name: stop.name,
      latitude: Number(stop.latitude),
      longitude: Number(stop.longitude),
    };
  }

  private rethrowWrite(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictException("Šifra stajališta već postoji");
    }
    throw error;
  }
}
