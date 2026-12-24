# BusConnect

Prototip za praćenje autobusa, raspored vozila i javni red vožnje. Radni plan je u `docs/plan-implementacije.md`.

Faza 2 je gotova: puna šema, seed za Zenicu i oznaka demonstracijskih podataka.

## Šta treba

- Node.js 22 ili noviji
- Docker, radi PostgreSQL 16

## Pokretanje

```powershell
Copy-Item .env.example .env
npm install
npx prisma generate
npm run db:up
npx prisma migrate dev
npx prisma db seed
npm run dev
```

PostgreSQL iz Composea sluša na `localhost:5433`, da se ne sudari s lokalnim PostgreSQL-om na 5432. API je na `http://localhost:3000`. Web je na `http://localhost:5173` i proxy-uje `/api` na API.

`GET /api/health` vraća `{ "status": "ok" }`.

Ručni upis tačke (token spike uređaja je `demo-phone-token`):

```powershell
Invoke-RestMethod "http://localhost:3000/api/tracking/osmand?id=demo-phone-token&lat=44.201500&lon=17.907200&timestamp=1766400000&speed=10&bearing=90&accuracy=5"
```

Simulator jedne tačke, uz pokrenut API:

```powershell
npm run simulate
```

Tačka simulatora ima `source=simulator` i na karti nosi oznaku demonstracijske lokacije. Token simulatora je `demo-sim-token`.

Seed upisuje linije A i B, sedam stajališta u Zenici, tri autobusa, dva vozača i polaske A1 u 08:00 i 09:00. Nalozi: `dispecer@demo.local` / `demo-dispecer`, `vozac1@demo.local` i `vozac2@demo.local` / `demo-vozac`. Prijava još nije urađena.

Karta na početnoj stranici crta posljednju tačku. Atribucija OpenStreetMapa je na karti. Javna stranica ima traku da su podaci demonstracijski.

Zaustavljanje baze: `npm run db:down`. Volume s podacima ostaje. `docker compose down -v` briše i podatke.

`.env` se ne commit-a. `JWT_SECRET` u primjeru je placeholder `change-me`.
