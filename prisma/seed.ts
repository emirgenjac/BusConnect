import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const token = process.env.SPIKE_DEVICE_TOKEN ?? "demo-phone-token";
const tokenHash = createHash("sha256").update(token).digest("hex");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const bus = await prisma.bus.upsert({
    where: { code: "DEMO-01" },
    update: {},
    create: { code: "DEMO-01" },
  });

  await prisma.device.upsert({
    where: { tokenHash },
    update: { name: "PHONE-DEMO", busId: bus.id, active: true },
    create: {
      name: "PHONE-DEMO",
      tokenHash,
      busId: bus.id,
      active: true,
    },
  });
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
