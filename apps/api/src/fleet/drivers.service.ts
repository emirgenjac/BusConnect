import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { PrismaService } from "../prisma/prisma.service";

export type DriverWrite = {
  name?: string;
  email?: string;
  password?: string;
  code?: string;
  phone?: string | null;
  active?: boolean;
};

const driverInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      active: true,
    },
  },
} as const;

@Injectable()
export class DriversService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const drivers = await this.prisma.driver.findMany({
      orderBy: { code: "asc" },
      include: driverInclude,
    });
    return drivers.map((driver) => this.toPublic(driver));
  }

  async get(id: string) {
    const driver = await this.prisma.driver.findUnique({
      where: { id },
      include: driverInclude,
    });
    if (!driver) {
      throw new NotFoundException("Vozač nije pronađen");
    }
    return this.toPublic(driver);
  }

  async create(input: DriverWrite) {
    const data = this.parseCreate(input);
    const passwordHash = await bcrypt.hash(data.password, 10);

    try {
      const driver = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: data.name,
            email: data.email,
            passwordHash,
            role: "driver",
            active: data.active,
          },
        });
        return tx.driver.create({
          data: {
            userId: user.id,
            code: data.code,
            phone: data.phone,
            active: data.active,
          },
          include: driverInclude,
        });
      });
      return this.toPublic(driver);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async update(id: string, input: DriverWrite) {
    const existing = await this.prisma.driver.findUnique({
      where: { id },
      include: driverInclude,
    });
    if (!existing) {
      throw new NotFoundException("Vozač nije pronađen");
    }

    const data = this.parseUpdate(input);
    const passwordHash = data.password
      ? await bcrypt.hash(data.password, 10)
      : undefined;

    try {
      const driver = await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            ...(data.name ? { name: data.name } : {}),
            ...(data.email ? { email: data.email } : {}),
            ...(passwordHash ? { passwordHash } : {}),
            ...(data.active !== undefined ? { active: data.active } : {}),
          },
        });
        return tx.driver.update({
          where: { id },
          data: {
            ...(data.code ? { code: data.code } : {}),
            ...(data.phone !== undefined ? { phone: data.phone } : {}),
            ...(data.active !== undefined ? { active: data.active } : {}),
          },
          include: driverInclude,
        });
      });
      return this.toPublic(driver);
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async remove(id: string) {
    const driver = await this.prisma.driver.findUnique({
      where: { id },
      include: {
        _count: { select: { assignments: true } },
      },
    });
    if (!driver) {
      throw new NotFoundException("Vozač nije pronađen");
    }
    if (driver._count.assignments > 0) {
      throw new ConflictException(
        "Vozač se ne može obrisati jer ima dodjele polazaka",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.driver.delete({ where: { id } });
      await tx.user.delete({ where: { id: driver.userId } });
    });
    return { ok: true };
  }

  private parseCreate(input: DriverWrite) {
    const parsed = this.parseUpdate(input);
    if (!parsed.name) {
      throw new BadRequestException("Ime vozača je obavezno");
    }
    if (!parsed.email) {
      throw new BadRequestException("E-pošta vozača je obavezna");
    }
    if (!parsed.password) {
      throw new BadRequestException("Lozinka vozača je obavezna");
    }
    if (!parsed.code) {
      throw new BadRequestException("Šifra vozača je obavezna");
    }
    return {
      name: parsed.name,
      email: parsed.email,
      password: parsed.password,
      code: parsed.code,
      phone: parsed.phone ?? null,
      active: parsed.active ?? true,
    };
  }

  private parseUpdate(input: DriverWrite) {
    const name = input.name?.trim();
    const email = input.email?.trim().toLowerCase();
    const password = input.password;
    const code = input.code?.trim();
    const phone =
      input.phone === undefined
        ? undefined
        : input.phone === null
          ? null
          : input.phone.trim() || null;

    if (input.name !== undefined && !name) {
      throw new BadRequestException("Ime vozača je obavezno");
    }
    if (input.email !== undefined && !email) {
      throw new BadRequestException("E-pošta vozača je obavezna");
    }
    if (input.email !== undefined && email && !email.includes("@")) {
      throw new BadRequestException("E-pošta nije važeća");
    }
    if (input.password !== undefined && !password) {
      throw new BadRequestException("Lozinka vozača je obavezna");
    }
    if (input.code !== undefined && !code) {
      throw new BadRequestException("Šifra vozača je obavezna");
    }

    return {
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      ...(password ? { password } : {}),
      ...(code ? { code } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(input.active !== undefined ? { active: Boolean(input.active) } : {}),
    };
  }

  private toPublic(driver: {
    id: string;
    code: string;
    phone: string | null;
    active: boolean;
    user: { id: string; name: string; email: string; active: boolean };
  }) {
    return {
      id: driver.id,
      code: driver.code,
      phone: driver.phone,
      active: driver.active && driver.user.active,
      name: driver.user.name,
      email: driver.user.email,
      userId: driver.user.id,
    };
  }

  private rethrowWrite(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictException("Šifra ili e-pošta već postoji");
    }
    throw error;
  }
}
