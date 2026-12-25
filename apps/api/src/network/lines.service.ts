import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export type LineWrite = {
  code?: string;
  name?: string;
  active?: boolean;
};

const lineInclude = {
  directions: {
    orderBy: { name: "asc" as const },
    select: {
      id: true,
      name: true,
      active: true,
    },
  },
} as const;

@Injectable()
export class LinesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const lines = await this.prisma.line.findMany({
      orderBy: { code: "asc" },
      include: lineInclude,
    });
    return lines.map((line) => this.toPublic(line));
  }

  async get(id: string) {
    const line = await this.prisma.line.findUnique({
      where: { id },
      include: lineInclude,
    });
    if (!line) {
      throw new NotFoundException("Linija nije pronađena");
    }
    return this.toPublic(line);
  }

  async create(input: LineWrite) {
    const data = this.parseCreate(input);
    try {
      const line = await this.prisma.line.create({
        data,
        include: lineInclude,
      });
      return this.toPublic(line);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async update(id: string, input: LineWrite) {
    await this.get(id);
    const data = this.parseUpdate(input);
    try {
      const line = await this.prisma.line.update({
        where: { id },
        data,
        include: lineInclude,
      });
      return this.toPublic(line);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async remove(id: string) {
    const line = await this.prisma.line.findUnique({
      where: { id },
      include: {
        _count: { select: { directions: true } },
      },
    });
    if (!line) {
      throw new NotFoundException("Linija nije pronađena");
    }
    if (line._count.directions > 0) {
      throw new ConflictException(
        "Linija se ne može obrisati jer ima smjerove",
      );
    }
    await this.prisma.line.delete({ where: { id } });
    return { ok: true };
  }

  private parseCreate(input: LineWrite) {
    const parsed = this.parseUpdate(input);
    if (!parsed.code) {
      throw new BadRequestException("Šifra linije je obavezna");
    }
    if (!parsed.name) {
      throw new BadRequestException("Naziv linije je obavezan");
    }
    return {
      code: parsed.code,
      name: parsed.name,
      active: parsed.active ?? true,
    };
  }

  private parseUpdate(input: LineWrite) {
    const code = input.code?.trim();
    const name = input.name?.trim();
    if (input.code !== undefined && !code) {
      throw new BadRequestException("Šifra linije je obavezna");
    }
    if (input.name !== undefined && !name) {
      throw new BadRequestException("Naziv linije je obavezan");
    }
    return {
      ...(code ? { code } : {}),
      ...(name ? { name } : {}),
      ...(input.active !== undefined ? { active: Boolean(input.active) } : {}),
    };
  }

  private toPublic(line: {
    id: string;
    code: string;
    name: string;
    active: boolean;
    directions: { id: string; name: string; active: boolean }[];
  }) {
    return {
      id: line.id,
      code: line.code,
      name: line.name,
      active: line.active,
      directions: line.directions,
    };
  }

  private rethrowWrite(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictException("Šifra linije već postoji");
    }
    throw error;
  }
}
