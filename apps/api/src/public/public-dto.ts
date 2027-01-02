export type PublicDirectionDto = {
  id: string;
  name: string;
};

export type PublicLineDto = {
  id: string;
  code: string;
  name: string;
  directions: PublicDirectionDto[];
};

export type PublicStopDto = {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
};

export type PublicStopTimeDto = {
  sequence: number;
  stopId: string;
  code: string;
  name: string;
  plannedTime: string;
};

export type PublicDepartureDto = {
  id: string;
  lineId: string;
  lineCode: string;
  lineName: string;
  directionId: string;
  directionName: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
  stopTimes: PublicStopTimeDto[];
};

export type PublicLatestDto = {
  busCode: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
  receivedAt: string;
  source: "device" | "simulator";
};

export type PublicActiveBusDto = {
  busCode: string;
  lineCode: string;
  lineName: string;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  source: "device" | "simulator" | null;
  fresh: boolean;
};

const PRIVATE_KEYS = new Set([
  "driver",
  "driverId",
  "driverCode",
  "driverName",
  "email",
  "phone",
  "token",
  "tokenHash",
  "password",
  "passwordHash",
  "assignment",
  "deviceName",
]);

export function assertPublicDto(value: unknown, path = "dto"): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertPublicDto(item, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (PRIVATE_KEYS.has(key)) {
      throw new Error(`Javni DTO ne smije imati polje ${path}.${key}`);
    }
    assertPublicDto(nested, `${path}.${key}`);
  }
}

export function toPublicLine(line: {
  id: string;
  code: string;
  name: string;
  directions: { id: string; name: string }[];
}): PublicLineDto {
  const dto: PublicLineDto = {
    id: line.id,
    code: line.code,
    name: line.name,
    directions: line.directions.map((direction) => ({
      id: direction.id,
      name: direction.name,
    })),
  };
  assertPublicDto(dto);
  return dto;
}

export function toPublicStop(stop: {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
}): PublicStopDto {
  const dto: PublicStopDto = {
    id: stop.id,
    code: stop.code,
    name: stop.name,
    latitude: stop.latitude,
    longitude: stop.longitude,
  };
  assertPublicDto(dto);
  return dto;
}

export function toPublicDeparture(departure: PublicDepartureDto): PublicDepartureDto {
  const dto: PublicDepartureDto = {
    id: departure.id,
    lineId: departure.lineId,
    lineCode: departure.lineCode,
    lineName: departure.lineName,
    directionId: departure.directionId,
    directionName: departure.directionName,
    serviceDate: departure.serviceDate,
    plannedStart: departure.plannedStart,
    plannedEnd: departure.plannedEnd,
    stopTimes: departure.stopTimes.map((item) => ({
      sequence: item.sequence,
      stopId: item.stopId,
      code: item.code,
      name: item.name,
      plannedTime: item.plannedTime,
    })),
  };
  assertPublicDto(dto);
  return dto;
}

export function toPublicActiveBus(bus: PublicActiveBusDto): PublicActiveBusDto {
  const dto: PublicActiveBusDto = {
    busCode: bus.busCode,
    lineCode: bus.lineCode,
    lineName: bus.lineName,
    latitude: bus.latitude,
    longitude: bus.longitude,
    recordedAt: bus.recordedAt,
    source: bus.source,
    fresh: bus.fresh,
  };
  assertPublicDto(dto);
  return dto;
}

export function toPublicLatest(position: {
  busCode: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
  receivedAt: string;
  source: "device" | "simulator";
}): PublicLatestDto {
  const dto: PublicLatestDto = {
    busCode: position.busCode,
    latitude: position.latitude,
    longitude: position.longitude,
    recordedAt: position.recordedAt,
    receivedAt: position.receivedAt,
    source: position.source,
  };
  assertPublicDto(dto);
  return dto;
}
