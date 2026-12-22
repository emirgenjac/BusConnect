# BusConnect

Prototip za praćenje autobusa, raspored vozila i javni red vožnje. Radni plan je u `docs/plan-implementacije.md`.

Faza 1 je GPS spike: uska šema (`buses`, `devices`, `positions`), prijem OsmAnd tačke i marker na Leaflet karti.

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
Invoke-RestMethod "http://localhost:3000/api/tracking/osmand?id=demo-phone-token&lat=43.856000&lon=18.431000&timestamp=1766400000&speed=10&bearing=90&accuracy=5"
```

Karta na početnoj stranici crta posljednju tačku. Atribucija OpenStreetMapa je na karti.

Zaustavljanje baze: `npm run db:down`. Volume s podacima ostaje. `docker compose down -v` briše i podatke.

`.env` se ne commit-a. `JWT_SECRET` u primjeru je placeholder `change-me`.
