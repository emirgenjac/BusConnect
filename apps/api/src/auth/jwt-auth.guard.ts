import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";
import { SESSION_COOKIE, type SessionUser } from "./session";

export type AuthedRequest = Request & { user?: SessionUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token || typeof token !== "string") {
      throw new UnauthorizedException("Niste prijavljeni");
    }
    request.user = await this.auth.userFromToken(token);
    return true;
  }
}
