# BusConnect

Prototip za praćenje autobusa, raspored vozila i javni red vožnje. Radni plan je u `docs/plan-implementacije.md`.

Faza 3 je gotova: prijava seed nalogom, httpOnly JWT kolačić, uloge i token uređaja. Faza 4 je gotova: dispečer vodi autobuse, vozače, linije, smjerove, stajališta i redoslijed, i vidi stajališta na karti. T05.1–T05.3 su gotovi: dispečer unosi polazak, vremena po stajalištu i dodjelu.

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

## Prijava

Nalozi iz seeda:

- dispečer: `dispecer@demo.local` / `demo-dispecer`
- vozač: `vozac1@demo.local` i `vozac2@demo.local` / `demo-vozac`

Prijava je na `http://localhost:5173/prijava`. Sesija je JWT u httpOnly kolačiću, 12 sati. `GET /api/auth/me` vraća ime i ulogu, bez hash-a lozinke.

Vozač na `GET /api/buses`, `GET /api/drivers`, `GET /api/lines`, `GET /api/directions`, `GET /api/stops` i `GET /api/departures` dobija 403. Dispečer vodi autobuse, vozače, linije, smjerove, stajališta i polaske, i može kreirati uređaj. Token uređaja se prikaže jednom; u bazi je SHA-256. Lozinka vozača se hešira i ne vraća se u API-ju. Koordinate stajališta se čuvaju i vraćaju. `PUT /api/directions/:id/stops` snima cijeli redoslijed odjednom: sequence kreće od 1, isto stajalište se na smjeru ne ponavlja. Dispečerska karta stajališta prikazuje markere s nazivom i atribucijom © OpenStreetMap contributors. Polazak ima lokalni datum, početak i kraj; kraj prije ili jednak početku je odbijen. `PUT /api/departures/:id/stop-times` snima jedno vrijeme za svako stajalište smjera; prvo stajalište je jednako početku polaska. `POST /api/departures/:id/assignment` dodjeljuje autobus i vozača; jedan polazak ima jednu dodjelu, uz vožnju `scheduled`. Preklop istog autobusa ili vozača je 409 `OVERLAP` s poljem `resource`. Forma dodjele kaže je li resurs autobus ili vozač. Interval je [početak, kraj): dodir granice prolazi. Brisanje autobusa pada ako autobus ima uređaje, dodjele ili mjerenja. Brisanje vozača pada ako ima dodjele. Brisanje linije pada ako ima smjerove. Brisanje smjera pada ako ima stajališta ili polaske. Brisanje stajališta pada ako je na smjeru.

## GPS

Ručni upis tačke (token spike uređaja je `demo-phone-token`):

```powershell
Invoke-RestMethod "http://localhost:3000/api/tracking/osmand?id=demo-phone-token&lat=44.201500&lon=17.907200&timestamp=1766400000&speed=10&bearing=90&accuracy=5"
```

Simulator jedne tačke, uz pokrenut API:

```powershell
npm run simulate
```

Tačka simulatora ima `source=simulator` i na karti nosi oznaku demonstracijske lokacije. Token simulatora je `demo-sim-token`. Prijem bez tokena je 401. Nevezan uređaj je 422 `DEVICE_UNBOUND`.

Seed upisuje linije A i B, sedam stajališta u Zenici, tri autobusa, dva vozača i polaske A1 u 08:00 i 09:00.

Karta na početnoj stranici crta posljednju tačku. Atribucija OpenStreetMapa je na karti. Javna stranica ima traku da su podaci demonstracijski.

Zaustavljanje baze: `npm run db:down`. Volume s podacima ostaje. `docker compose down -v` briše i podatke.

`.env` se ne commit-a. `JWT_SECRET` u primjeru je placeholder `change-me`.
