import "dotenv/config";
import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const phoneToken = process.env.SPIKE_DEVICE_TOKEN ?? "demo-phone-token";
const simToken = process.env.SPIKE_SIM_TOKEN ?? "demo-sim-token";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const stops = [
  { code: "CEN", name: "Centar", latitude: 44.2034, longitude: 17.9078 },
  { code: "SKO", name: "Škola", latitude: 44.2082, longitude: 17.9135 },
  { code: "TRZ", name: "Tržnica", latitude: 44.1996, longitude: 17.9148 },
  { code: "MOS", name: "Most", latitude: 44.1954, longitude: 17.9212 },
  { code: "PRG", name: "Prigrad", latitude: 44.1888, longitude: 17.9294 },
  { code: "KOL", name: "Kolodvor", latitude: 44.2011, longitude: 17.8992 },
  { code: "NAS", name: "Naselje", latitude: 44.2116, longitude: 17.9014 },
] as const;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function serviceDateToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Sarajevo",
  }).format(new Date());
}

function sarajevoInstant(serviceDate: string, hhmm: string) {
  const utcGuess = new Date(`${serviceDate}T${hhmm}:00Z`);
  const shown = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Sarajevo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(utcGuess);
  const asIfUtc = new Date(`${shown.replace(" ", "T")}Z`);
  return new Date(utcGuess.getTime() - (asIfUtc.getTime() - utcGuess.getTime()));
}

async function upsertUser(
  email: string,
  name: string,
  password: string,
  role: "dispatcher" | "driver",
) {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role, active: true },
    create: { email, name, passwordHash, role, active: true },
  });
}

async function upsertDirection(
  lineId: string,
  name: string,
  stopCodes: string[],
  stopIds: Map<string, string>,
) {
  const existing = await prisma.direction.findFirst({
    where: { lineId, name },
  });
  const direction =
    existing ??
    (await prisma.direction.create({
      data: { lineId, name, active: true },
    }));

  for (const [index, code] of stopCodes.entries()) {
    const stopId = stopIds.get(code);
    if (!stopId) {
      throw new Error(`Nema stajališta ${code}`);
    }
    await prisma.directionStop.upsert({
      where: {
        directionId_stopId: { directionId: direction.id, stopId },
      },
      update: { sequence: index + 1 },
      create: {
        directionId: direction.id,
        stopId,
        sequence: index + 1,
      },
    });
  }

  return direction;
}

async function upsertDeparture(
  directionId: string,
  serviceDate: string,
  start: string,
  end: string,
  stopMinutes: string[],
) {
  const plannedStart = sarajevoInstant(serviceDate, start);
  const plannedEnd = sarajevoInstant(serviceDate, end);
  const existing = await prisma.plannedDeparture.findFirst({
    where: { directionId, plannedStart },
  });
  const departure =
    existing ??
    (await prisma.plannedDeparture.create({
      data: {
        directionId,
        serviceDate: new Date(`${serviceDate}T00:00:00.000Z`),
        plannedStart,
        plannedEnd,
        status: "scheduled",
      },
    }));

  const directionStops = await prisma.directionStop.findMany({
    where: { directionId },
    orderBy: { sequence: "asc" },
  });
  if (directionStops.length !== stopMinutes.length) {
    throw new Error("Broj vremena ne odgovara broju stajališta");
  }

  for (const [index, directionStop] of directionStops.entries()) {
    await prisma.plannedStopTime.upsert({
      where: {
        plannedDepartureId_directionStopId: {
          plannedDepartureId: departure.id,
          directionStopId: directionStop.id,
        },
      },
      update: { plannedTime: sarajevoInstant(serviceDate, stopMinutes[index]) },
      create: {
        plannedDepartureId: departure.id,
        directionStopId: directionStop.id,
        plannedTime: sarajevoInstant(serviceDate, stopMinutes[index]),
      },
    });
  }

  return departure;
}

async function main() {
  const dispatcher = await upsertUser(
    "dispecer@demo.local",
    "Dispečer Demo",
    "demo-dispecer",
    "dispatcher",
  );
  const driverUser1 = await upsertUser(
    "vozac1@demo.local",
    "Vozač Jedan",
    "demo-vozac",
    "driver",
  );
  const driverUser2 = await upsertUser(
    "vozac2@demo.local",
    "Vozač Dva",
    "demo-vozac",
    "driver",
  );

  const driver1 = await prisma.driver.upsert({
    where: { code: "V-01" },
    update: { userId: driverUser1.id, phone: "061000001", active: true },
    create: {
      userId: driverUser1.id,
      code: "V-01",
      phone: "061000001",
      active: true,
    },
  });
  await prisma.driver.upsert({
    where: { code: "V-02" },
    update: { userId: driverUser2.id, phone: "061000002", active: true },
    create: {
      userId: driverUser2.id,
      code: "V-02",
      phone: "061000002",
      active: true,
    },
  });

  const buses = [];
  for (const code of ["DEMO-01", "DEMO-02", "DEMO-03"]) {
    buses.push(
      await prisma.bus.upsert({
        where: { code },
        update: { plate: code, capacity: 40, active: true },
        create: { code, plate: code, capacity: 40, active: true },
      }),
    );
  }

  for (const device of [
    { name: "PHONE-DEMO", token: phoneToken },
    { name: "SIM-DEMO", token: simToken },
  ]) {
    const tokenHash = hashToken(device.token);
    await prisma.device.upsert({
      where: { tokenHash },
      update: { name: device.name, busId: buses[0].id, active: true },
      create: {
        name: device.name,
        tokenHash,
        busId: buses[0].id,
        active: true,
      },
    });
  }

  const stopIds = new Map<string, string>();
  for (const stop of stops) {
    const saved = await prisma.stop.upsert({
      where: { code: stop.code },
      update: {
        name: stop.name,
        latitude: stop.latitude,
        longitude: stop.longitude,
      },
      create: stop,
    });
    stopIds.set(stop.code, saved.id);
  }

  const lineA = await prisma.line.upsert({
    where: { code: "A" },
    update: { name: "Centar–Prigrad", active: true },
    create: { code: "A", name: "Centar–Prigrad", active: true },
  });
  const lineB = await prisma.line.upsert({
    where: { code: "B" },
    update: { name: "Kolodvor–Naselje", active: true },
    create: { code: "B", name: "Kolodvor–Naselje", active: true },
  });

  const a1 = await upsertDirection(
    lineA.id,
    "Centar → Prigrad",
    ["CEN", "SKO", "TRZ", "MOS", "PRG"],
    stopIds,
  );
  await upsertDirection(
    lineA.id,
    "Prigrad → Centar",
    ["PRG", "MOS", "TRZ", "SKO", "CEN"],
    stopIds,
  );
  await upsertDirection(
    lineB.id,
    "Kolodvor → Naselje",
    ["KOL", "TRZ", "NAS"],
    stopIds,
  );

  const serviceDate = serviceDateToday();
  const first = await upsertDeparture(a1.id, serviceDate, "08:00", "08:40", [
    "08:00",
    "08:08",
    "08:16",
    "08:24",
    "08:35",
  ]);
  await upsertDeparture(a1.id, serviceDate, "09:00", "09:40", [
    "09:00",
    "09:08",
    "09:16",
    "09:24",
    "09:35",
  ]);

  const assignment = await prisma.assignment.findUnique({
    where: { plannedDepartureId: first.id },
  });
  if (!assignment) {
    await prisma.assignment.create({
      data: {
        plannedDepartureId: first.id,
        busId: buses[0].id,
        driverId: driver1.id,
        assignedById: dispatcher.id,
      },
    });
  }

  const trip = await prisma.trip.findUnique({
    where: { plannedDepartureId: first.id },
  });
  if (!trip) {
    await prisma.trip.create({
      data: { plannedDepartureId: first.id, status: "scheduled" },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
