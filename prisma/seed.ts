import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const phoneToken = process.env.SPIKE_DEVICE_TOKEN ?? "demo-phone-token";
const simToken = process.env.SPIKE_SIM_TOKEN ?? "demo-sim-token";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function upsertDevice(name: string, token: string, busId: string) {
  const tokenHash = hashToken(token);
  await prisma.device.upsert({
    where: { tokenHash },
    update: { name, busId, active: true },
    create: { name, tokenHash, busId, active: true },
  });
}

async function main() {
  const bus = await prisma.bus.upsert({
    where: { code: "DEMO-01" },
    update: { plate: "DEMO-01", capacity: 40, active: true },
    create: { code: "DEMO-01", plate: "DEMO-01", capacity: 40, active: true },
  });

  await upsertDevice("PHONE-DEMO", phoneToken, bus.id);
  await upsertDevice("SIM-DEMO", simToken, bus.id);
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
