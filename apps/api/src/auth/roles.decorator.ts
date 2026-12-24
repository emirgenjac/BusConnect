import { SetMetadata } from "@nestjs/common";
import type { SessionRole } from "./session";

export const ROLES_KEY = "roles";

export const Roles = (...roles: SessionRole[]) => SetMetadata(ROLES_KEY, roles);
