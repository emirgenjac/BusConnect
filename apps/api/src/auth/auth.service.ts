import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import bcrypt from "bcrypt";
import { PrismaService } from "../prisma/prisma.service";
import type { JwtPayload, SessionUser } from "./session";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalized },
      include: { driver: true },
    });
    if (!user || !user.active) {
      throw new UnauthorizedException("Prijava nije uspjela");
    }
    if (user.role === "driver" && (!user.driver || !user.driver.active)) {
      throw new UnauthorizedException("Prijava nije uspjela");
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException("Prijava nije uspjela");
    }

    const session = this.toSession(user);
    const token = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    } satisfies JwtPayload);
    return { session, token };
  }

  async userFromToken(token: string): Promise<SessionUser> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException("Sesija nije važeća");
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { driver: true },
    });
    if (!user || !user.active) {
      throw new UnauthorizedException("Sesija nije važeća");
    }
    if (user.role === "driver" && (!user.driver || !user.driver.active)) {
      throw new UnauthorizedException("Sesija nije važeća");
    }
    return this.toSession(user);
  }

  private toSession(user: {
    id: string;
    name: string;
    email: string;
    role: SessionUser["role"];
  }): SessionUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}
