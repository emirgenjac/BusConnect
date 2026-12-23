import "dotenv/config";

const api = process.env.SIM_API_URL ?? "http://localhost:3000";
const token = process.env.SPIKE_SIM_TOKEN ?? "demo-sim-token";

async function main() {
  const response = await fetch(`${api}/api/tracking/positions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: token,
      lat: 44.2015,
      lon: 17.9072,
      timestamp: new Date().toISOString(),
      accuracy: 6,
      heading: 45,
      speedMps: 4.2,
    }),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Simulator nije upisao tačku: HTTP ${response.status} ${text}`);
  }

  console.log(text);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
