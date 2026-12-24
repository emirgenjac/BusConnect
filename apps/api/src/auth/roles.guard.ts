import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "./roles.decorator";
import type { AuthedRequest } from "./jwt-auth.guard";
import type { SessionRole } from "./session";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<SessionRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException("Niste prijavljeni");
    }

    const allowed =
      roles.includes(user.role) ||
      (user.role === "admin" && roles.includes("dispatcher"));
    if (!allowed) {
      throw new ForbiddenException("Nemate pravo pristupa");
    }
    return true;
  }
}
