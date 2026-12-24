import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { DevicesService } from "./devices.service";

export type DeviceRecord = Awaited<ReturnType<DevicesService["resolveActive"]>>;

export type DeviceRequest = Request & { device?: DeviceRecord };

export function readDeviceToken(request: Request) {
  const queryId = request.query?.id;
  const body = (request.body ?? {}) as { id?: unknown; token?: unknown };
  const header = request.header("x-device-token");
  const raw =
    (typeof queryId === "string" ? queryId : undefined) ??
    (typeof body.id === "string" ? body.id : undefined) ??
    (typeof body.token === "string" ? body.token : undefined) ??
    header ??
    "";
  return raw.trim();
}

@Injectable()
export class DeviceGuard implements CanActivate {
  constructor(private readonly devices: DevicesService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<DeviceRequest>();
    const token = readDeviceToken(request);
    if (!token) {
      throw new UnauthorizedException("Nedostaje token uređaja");
    }
    request.device = await this.devices.resolveActive(token);
    return true;
  }
}
