# BusConnect — plan implementacije

Budžet implementacije je **140 sati**. Redoslijed faza se ne mijenja. Sati ispod su napor po tasku, ne kalendar.

Ovaj dokument je radni plan za kod. Elaborat (`docs/BusConnect-elaborat-i-plan.pdf`) ostaje izvor zahtjeva. Ovdje nema uvoda o praksi, mapiranja na tačke zadatka, izvora, licenci ni proširenja poslije predaje.

## Stanje

| Stavka | Sati | U zbiru od 140 |
| --- | ---: | --- |
| Faza 0 — okruženje | 8 | da, urađeno |
| T01.1 uska šema | 2 | da, urađeno |
| T01.2 OsmAnd prijem | 3 | da, urađeno |
| T01.4 Leaflet marker | 3 | da, urađeno |
| T01.3 simulator | 2 | da, urađeno |
| T02.1 puna šema | 5 | da, urađeno |
| T02.2 seed | 4 | da, urađeno |
| T02.3 oznaka dema | 1 | da, urađeno |
| T02.4 indeksi | 2 | da, urađeno |
| T03.1 prijava | 3 | da, urađeno |
| T03.2 uloge | 3 | da, urađeno |
| T03.3 token uređaja | 2 | da, urađeno |
| T04.1 CRUD autobusa | 2 | da, urađeno |
| T04.2 CRUD vozača | 3 | da, urađeno |
| T04.3 CRUD linija i smjerova | 3 | da, urađeno |
| T04.4 CRUD stajališta | 2 | da, urađeno |
| T04.5 redoslijed stajališta | 3 | da, urađeno |
| T04.6 karta stajališta | 3 | da, urađeno |
| T05.1 polazak datum, početak, kraj | 3 | da, urađeno |
| T05.2 vremena po stajalištu | 3 | da, urađeno |
| T05.3 dodjela i trip scheduled | 3 | da, urađeno |
| T05.4 preklop R3–R5 | 4 | da, urađeno |
| T05.5 poruka koji resurs | 1 | da, urađeno |
| T05.6 otkaz oslobađa interval | 2 | da, urađeno |
| T06.1 vozač vidi samo svoje polaske | 2 | da, urađeno |
| T06.2 početak, status active, kašnjenje | 2 | da, urađeno |
| T06.3 završetak | 2 | da, urađeno |
| T06.4 GPS samo uz aktivnu vožnju | 2 | da, urađeno |
| T07.1 javni API linija, stajališta i polazaka | 3 | da, urađeno |
| T07.2 javni DTO bez privatnih polja | 1 | da, urađeno |
| T07.3 putnička stranica | 3 | da, urađeno |
| T07.4 karta aktivnih autobusa | 3 | da, urađeno |
| T07.5 prag 90 s i skidanje nakon završetka | 2 | da, urađeno |
| **Implementacija do sada** | **90** | **90 / 140** |

Ostaje **50 sati** implementacije. Sljedeći task je T08.1, dnevni raspored (3 h).

## Šta se gradi

Prototip jednog prevoznika. Dispečer vodi šifrarnike i planira polaske. Isti autobus ili isti vozač ne može dobiti dva polaska čiji se intervali sijeku. Vozač vidi samo svoje polaske, potvrdi početak i kraj, i tokom vožnje ne gleda u ekran. GPS šalje Traccar Client ili simulator, samo dok je vožnja tog autobusa aktivna. Putnik na telefonu vidi red vožnje i svježu lokaciju. Kašnjenje je `started_at − planned_start` u sekundama, sa znakom. Nije prognoza dolaska.

Donja granica dema: dvije linije, pet stajališta, tri autobusa. Seed ide iznad toga da linija B ima vlastita krajnja stajališta.

## Van opsega

Ne ulazi u ovih 140 sati: optimizacija rasporeda, karte i naplata, navigacija, map-matching, ETA po stajalištima, GTFS, veza sa stvarnim prevoznikom, ugradnja u vozilo, namjenski tracker, više prevoznika, istorija traga kao player.

## Stack i repozitorij

Node.js 22 ili noviji, TypeScript. NestJS API. PostgreSQL 16 u Docker Composeu, Prisma. React, Vite, Tailwind, React Router. Leaflet i OpenStreetMap pločice. GPS preko Traccar Clienta (OsmAnd) i `npm run simulate`. Testovi: Vitest i Supertest.

```
apps/api/src/     auth  fleet  network  planning  tracking  public  reports
apps/web/src/pages/   dispecer  vozac  javno
prisma/schema.prisma
prisma/seed.ts          od faze 2
docker-compose.yml
.env.example            tajni nema; JWT je change-me
```

Vremena u bazi su `timestamptz` (UTC). Ekran i CSV prikazuju Europe/Sarajevo. `service_date` je lokalni datum. Preklop poredi apsolutne trenutke.

## Uloge

Putnik nema nalog. Uređaj ima token, odvojen od lozinke vozača. `admin` dijeli ekrane s dispečerom.

| Akcija | admin | dispečer | vozač | putnik | uređaj |
| --- | --- | --- | --- | --- | --- |
| Šifrarnici i polasci | da | da | ne | ne | ne |
| Dodjela i dnevni raspored | da | da | ne | ne | ne |
| Svoji polasci, početak i kraj | ne | zatvaranje zaglavljene vožnje | samo svoji | ne | ne |
| Upis GPS | ne | ne | ne | ne | da, uz aktivnu vožnju |
| Javni red i karta | da | da | da | da | ne |
| CSV | da | da | ne | ne | ne |

Javni odgovor nema ime, telefon, e-poštu vozača, hash lozinke ni token uređaja.

## Pravila

| ID | Pravilo |
| --- | --- |
| R1 | Jedna organizacija. Nema tabele prevoznika. |
| R2 | Polazak ima najviše jednu dodjelu: tačno jedan autobus i jedan vozač. |
| R3 | Interval je poluotvoren: [početak, kraj). Sijeku se ako je početak jednog strogo prije kraja drugog i obrnuto. Dodir 08:40 i 08:40 prolazi. |
| R4 | Isti autobus ne dobija dva polaska koja se sijeku, dok polazak i vožnja nisu otkazani. |
| R5 | Isto za vozača. |
| R6 | Autobus nema dvije vožnje u statusu active. Ni vozač. |
| R7 | Vozač čita i pokreće samo polaske na kojima je dodijeljen. |
| R8 | GPS tačka ide uz aktivnu vožnju autobusa na koji je uređaj vezan. Uređaj bez autobusa se odbija. |
| R9 | Javni DTO nema ime, telefon ni e-poštu vozača. |
| R10 | Vožnja koja nije active ne daje marker. Završetak odmah skida autobus. |
| R11 | Mjerenje starije od 90 sekundi nije živa pozicija. Ostaje red vožnje i poruka da svježe lokacije nema. |
| R12 | Kad mjerenje izostane, koordinata se ne izmišlja iz prethodne tačke, brzine ni reda. |
| R13 | Kašnjenje je samo odstupanje početka. |
| R14 | Isti uređaj i isti `recorded_at` ne prave drugi red. Drugi paket je uspjeh, već viđen. |
| R15 | Karta crta unesene tačke stajališta. Geometrija ceste nije obavezna. |
| R16 | Otkazivanje dok vožnja nije počela. Aktivnu vožnju dispečer zatvara kao završenu. |
| R17 | Izvor `simulator` nosi oznaku „demonstracijska lokacija“ na obje karte. |
| R18 | Javne rute i GPS prijem imaju limit. |

Preklop (R4, R5) je jedna transakcija: zaključati red autobusa i red vozača, pročitati dodjele, tek onda upisati. Baza drži jedinstvenost dodjele, vožnje, redoslijeda stajališta i para uređaj–vrijeme. Ona ne izražava isključenje preko dvije tabele, zato je transakcija izvor istine, a testovi je drže.

```
postoji druga dodjela gdje
  polazak nije otkazan
  i vožnja nije otkazana
  i (isti autobus ili isti vozač)
  i planned_start < novi_kraj
  i novi_pocetak < planned_end
```

## Model

Trinaest tabela. Vozač je profil 1:1 uz nalog. `positions.bus_id` se upisuje iz aktivne vožnje u istom insertu. Klijent ne šalje `bus_id`.

Jedinstvenost: `users.email`, `drivers.user_id`, `drivers.code`, `buses.code`, `buses.plate`, `lines.code`, `stops.code`, `direction_stops (direction_id, sequence)`, `direction_stops (direction_id, stop_id)`, `planned_stop_times (planned_departure_id, direction_stop_id)`, `assignments.planned_departure_id`, `trips.planned_departure_id`, `positions (device_id, recorded_at)`.

Indeksi: `positions (trip_id, recorded_at)`, `positions (bus_id, recorded_at)`.

| Skup | Vrijednosti |
| --- | --- |
| role | admin, dispatcher, driver |
| departure status | scheduled, cancelled |
| trip status | scheduled, active, completed, cancelled |
| position source | device, simulator |

Kolone koje pravila čitaju:

- `users`: name, email, password_hash (bcrypt, nikad u API-ju), role, active
- `drivers`: user_id, code, phone (prazno dozvoljeno, nije javno), active
- `buses`: code, plate, capacity (ne ulazi u pravila), active, notes
- `devices`: name, token_hash (SHA-256, jedinstven), bus_id (prazno dozvoljeno), active, last_seen_at
- `lines`: code, name, active
- `directions`: line_id, name, active
- `stops`: code, name, latitude, longitude — numeric(9,6)
- `direction_stops`: direction_id, stop_id, sequence od 1
- `planned_departures`: direction_id, service_date, planned_start, planned_end (kraj strogo poslije početka), status
- `planned_stop_times`: planned_departure_id, direction_stop_id, planned_time (prvo stajalište = početak)
- `assignments`: planned_departure_id, bus_id, driver_id, assigned_by, assigned_at
- `trips`: planned_departure_id, status, started_at, ended_at, departure_delay_seconds
- `positions`: trip_id, bus_id, device_id, latitude, longitude, accuracy_m, speed_mps, heading, recorded_at, received_at, source

Vožnja nastaje zajedno s dodjelom, u statusu scheduled.

## Sigurnost koja ide u kod

- Lozinka: bcrypt. Sesija: potpisani JWT u httpOnly kolačiću, SameSite=Lax, 12 sati. Secure samo van localhosta.
- Token uređaja se pokaže jednom. U bazi je SHA-256.
- CORS samo za `WEB_ORIGIN`. Helmet. Validacija odbija tijelo krivog oblika.
- Širina −90..90, dužina −180..180. `recorded_at` ne smije biti više od 120 sekundi u budućnosti.
- Limit: javna karta 60/min po IP, prijem 120/min po uređaju, prijava 10/min po IP. Prekoračenje je 429.
- `.env` nije u gitu. U repozitoriju je `.env.example`.

Greške: preklop 409 `OVERLAP` s poljem `resource` = `bus` ili `driver`. GPS bez aktivne vožnje 422 `NO_ACTIVE_TRIP`. Nevezan uređaj 422 `DEVICE_UNBOUND`. Loše koordinate 400.

## API

Prefiks `/api`. JSON, osim OsmAnd prijema koji prima i query. Ako Traccar Client gađa korijen hosta, isti handler ide i na korijen. To se provjeri u fazi 1.

| Metoda i ruta | Ko | Svrha |
| --- | --- | --- |
| POST /api/auth/login | nalog | httpOnly kolačić |
| POST /api/auth/logout | nalog | briše kolačić |
| GET /api/auth/me | nalog | ime i uloga, bez hash-a |
| CRUD /api/buses | dispečer | vozni park |
| CRUD /api/drivers | dispečer | profil i nalog vozača |
| CRUD /api/devices | dispečer | token jednom pri kreiranju |
| CRUD /api/lines | dispečer | linije |
| CRUD /api/directions | dispečer | smjerovi |
| PUT /api/directions/:id/stops | dispečer | cijeli redoslijed odjednom |
| CRUD /api/stops | dispečer | stajališta |
| CRUD /api/departures | dispečer | polazak, vremena, otkaz po R16 |
| POST /api/departures/:id/assignment | dispečer | dodjela, 409 pri preklopu |
| GET /api/schedule?date= | dispečer | dnevni raspored |
| GET /api/reports/trips.csv?date= | dispečer | CSV |
| GET /api/driver/departures | vozač | samo vlastiti |
| POST /api/driver/trips/:id/start | vozač | početak i kašnjenje |
| POST /api/driver/trips/:id/finish | vozač | završetak |
| POST /api/departures/:id/force-finish | dispečer | zatvaranje active vožnje |
| GET\|POST /api/tracking/osmand | uređaj | id, lat, lon, timestamp, speed, bearing, accuracy |
| POST /api/tracking/positions | uređaj | JSON simulatora, isti upis |
| GET /api/public/lines | javno | aktivne linije i smjerovi |
| GET /api/public/stops | javno | stajališta |
| GET /api/public/departures | javno | plan po datumu i liniji ili stajalištu |
| GET /api/public/active-buses | javno | samo active, bez vozača; staro mjerenje je poruka, bez koordinate markera |

CSV kolone: datum, linija, smjer, planirani početak, stvarni početak, stvarni kraj, autobus, vozač, kašnjenje pri polasku u sekundama, broj mjerenja, status, izvor posljednje tačke. Javnog CSV-a nema.

OsmAnd `id` je token uređaja. Brzina stiže kako je klijent pošalje; u bazi je m/s.

## Ekrani

| Ekran | Ko | Gotovo kad |
| --- | --- | --- |
| Prijava | dispečer, vozač | seed nalog ulazi |
| Danas | dispečer | polasci datuma, status, autobus, vozač, kašnjenje |
| Autobusi, vozači, uređaji | dispečer | token se vidi jednom |
| Linije i smjerovi | dispečer | redoslijed gore/dolje, karta tačaka |
| Stajališta | dispečer | naziv, šifra, koordinate, marker |
| Polazak | dispečer | vremena i dodjela; preklop ostaje na formi, bez SQL-a |
| Aktivna karta | dispečer | autobusi, vrijeme mjerenja, simulator, vozač |
| Realizacija | dispečer | plan, početak, kraj, kašnjenje, broj tačaka, CSV dana |
| Moji polasci | vozač | Počni i Završi; rečenica da ekran tokom vožnje nije potreban |
| Javna stranica | putnik | linija ili stajalište, datum, red, karta; na 390 px nema vodoravnog skrola stranice |

Javna stranica je prvo složena za uski ekran. Dispečerske tabele se na uskom ekranu prelamaju u blokove. Svaka karta ima „© OpenStreetMap contributors“.

## Konstante i seed nalozi

`STALE_AFTER_SECONDS=90`. Budućnost mjerenja: 120 s. JWT: 12 h.

Demonstracijske lozinke, namjerno slabe: `dispecer@demo.local` / `demo-dispecer`, `vozac1@demo.local` i `vozac2@demo.local` / `demo-vozac`.

| Šifra | Naziv | Širina | Dužina |
| --- | --- | ---: | ---: |
| CEN | Centar | 44.2034 | 17.9078 |
| SKO | Škola | 44.2082 | 17.9135 |
| TRZ | Tržnica | 44.1996 | 17.9148 |
| MOS | Most | 44.1954 | 17.9212 |
| PRG | Prigrad | 44.1888 | 17.9294 |
| KOL | Kolodvor | 44.2011 | 17.8992 |
| NAS | Naselje | 44.2116 | 17.9014 |

| Linija | Smjer | Redoslijed |
| --- | --- | --- |
| A Centar–Prigrad | A1 Centar → Prigrad | Centar, Škola, Tržnica, Most, Prigrad |
| A Centar–Prigrad | A2 Prigrad → Centar | obrnuti A1 |
| B Kolodvor–Naselje | B1 Kolodvor → Naselje | Kolodvor, Tržnica, Naselje |

Autobusi DEMO-01, DEMO-02, DEMO-03. Vozači V-01 i V-02. Uređaji PHONE-DEMO na DEMO-01 i SIM-DEMO. Na datum dema, smjer A1: 08:00–08:40 (Centar 08:00, Škola 08:08, Tržnica 08:16, Most 08:24, Prigrad 08:35) i 09:00–09:40 istim razmacima. Prvi polazak je dodijeljen paru DEMO-01 i V-01. Drugi ostaje slobodan.

Traka u UI i seed kažu da su podaci demonstracijski. Koordinate nisu službena stajališta.

## Tok jednog polaska

1. Dispečer unese liniju, smjer, stajališta i redoslijed.
2. Otvori polazak za lokalni datum, početak, kraj i vremena po stajalištima.
3. Dodijeli autobus i vozača. Pad R4 ili R5 je 409 i baza ostaje netaknuta. Prolaz stvara dodjelu i vožnju scheduled.
4. Vozač potvrdi početak. Status active, upis `started_at` i `departure_delay_seconds`.
5. Uređaj šalje mjerenje svakih 15–30 s. API nađe uređaj i aktivnu vožnju njegovog autobusa.
6. Javna stranica povlači aktivne autobuse. Dispečer vidi isti skup plus vozača.
7. Završetak stavlja completed. Javni upit više ne vraća taj autobus. Kašnjenje ostaje u CSV-u.

Pozitivan delay na ekranu i u CSV-u nosi natpis „Kašnjenje pri polasku“. Negativan je raniji polazak i nema taj natpis. Nula je polazak na vrijeme.

## Milestone-i

| Milestone | Kraj | Kumulativno | Dokaz |
| --- | --- | ---: | --- |
| M1 Zahtjevi, stack, prijem GPS-a | faza 1 | 18 h | Elaborat plus jedna tačka na Leaflet karti |
| M2 Baza, API, stajališta na karti | faza 4 | 54 h | Šifrarnici rade, migracija se diže iz prazne baze |
| M3 Poslovne funkcije | faza 8 | 100 h | Dodjela, preklop, vožnja, javni pregled, kašnjenje, CSV |
| M4 Testovi, uputstva, demo | faza 12 | 140 h | Izvještaj testova, uputstva, proba jednim telefonom |

Faza 1 treba pasti u prvih 18 sati, prije ostatka panela.

## Faze i taskovi

Sati unutar faze daju zbir faze. Zbir faza je 140.

| Faza | Sadržaj | h | Kumulativno |
| --- | --- | ---: | ---: |
| 0 | Repozitorij, Docker, prazan NestJS, prazan React, README | 8 | 8 |
| 1 | GPS spike: OsmAnd, jedna tačka, marker. M1 | 10 | 18 |
| 2 | Puna Prisma šema, migracija, seed | 12 | 30 |
| 3 | Prijava, uloge, token uređaja | 8 | 38 |
| 4 | Dispečerski šifrarnici i stajališta na karti. M2 | 16 | 54 |
| 5 | Polasci, vremena, dodjela, preklop, otkaz | 16 | 70 |
| 6 | Vozač: svoji polasci, početak, kraj, GPS uz aktivnu vožnju | 8 | 78 |
| 7 | Javni pregled, prag 90 s, skidanje s karte, oznaka simulatora | 12 | 90 |
| 8 | Dnevni raspored, realizacija, CSV, natpis kašnjenja. M3 | 10 | 100 |
| 9 | Limiti, dupli paket, nevažeći GPS, CORS, zaglavlja | 8 | 108 |
| 10 | Testovi matrice i izvještaj | 12 | 120 |
| 11 | Uputstva, ograničenja, scenarij dema, šablon dnevnika | 10 | 130 |
| 12 | Ispravke i proba jednim telefonom. M4 | 10 | 140 |

### Faza 0 — okruženje (8 h) — urađeno

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T00.1 | Repozitorij, .gitignore, .env.example, Docker Compose za PostgreSQL | 2 | — | Baza se diže, u gitu nema tajni |
| T00.2 | NestJS skelet, TypeScript, GET /api/health | 3 | T00.1 | Health vraća 200 |
| T00.3 | Vite, React, Tailwind, proxy prema API-ju | 2 | T00.1 | Web se otvara i zove health |
| T00.4 | README: instalacija i pokretanje | 1 | T00.2 | Koraci su ponovljivi na čistom checkoutu |

### Faza 1 — GPS spike (10 h)

Uska šema: bus, device, position. Puna šema je faza 2, migracijom nad istom bazom. Faza 1 je urađena.

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T01.1 | Uska Prisma šema | 2 | T00.2 | Migracija prolazi — urađeno |
| T01.2 | GET i POST /api/tracking/osmand | 3 | T01.1 | Ručni zahtjev upisuje tačku — urađeno |
| T01.3 | Simulator jedne tačke, source=simulator | 2 | T01.2 | Skripta upiše red koji se razlikuje od telefona — urađeno |
| T01.4 | Leaflet marker posljednje tačke i OSM atribucija | 3 | T01.2 | Marker stoji na poslatoj koordinati — urađeno |

### Faza 2 — šema i seed (12 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T02.1 | Puna šema i migracija | 5 | T01.1 | Sve tabele i jedinstvenosti postoje — urađeno |
| T02.2 | Seed, uključujući polaske 08:00 i 09:00 | 4 | T02.1 | 2 linije, 7 stajališta, 3 autobusa, 2 vozača — urađeno |
| T02.3 | Oznaka demonstracijskih podataka u seedu i na traci | 1 | T02.2 | Traka je vidljiva na javnoj stranici — urađeno |
| T02.4 | Indeksi iz modela | 2 | T02.1 | Dupli redoslijed i dupla dodjela padaju u bazi — urađeno |

### Faza 3 — pristup (8 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T03.1 | Prijava, httpOnly JWT, odjava | 3 | T02.2 | Dispečer ulazi seed nalogom — urađeno |
| T03.2 | RolesGuard za admin, dispatcher i driver | 3 | T03.1 | Vozač dobija 403 na šifrarniku — urađeno |
| T03.3 | Token uređaja, hash, DeviceGuard | 2 | T02.1 | Token se vidi jednom, u bazi je hash — urađeno |

### Faza 4 — šifrarnici (16 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T04.1 | CRUD autobusa | 2 | T03.2 | Novi autobus je u listi — urađeno |
| T04.2 | CRUD vozača, profil uz nalog | 3 | T03.2 | Vozač se može prijaviti — urađeno |
| T04.3 | CRUD linija i smjerova | 3 | T03.2 | Linija ima dva smjera — urađeno |
| T04.4 | CRUD stajališta s koordinatama | 2 | T03.2 | Koordinate se čuvaju i vraćaju — urađeno |
| T04.5 | Redoslijed stajališta na smjeru | 3 | T04.3, T04.4 | Sequence je jedinstven, stajalište se ne ponavlja — urađeno |
| T04.6 | Karta stajališta u dispečerskom prikazu | 3 | T04.4 | Markeri imaju naziv i OSM atribuciju — urađeno |

### Faza 5 — plan i preklop (16 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T05.1 | Polazak: datum, početak, kraj | 3 | T04.3 | Kraj prije početka je odbijen — urađeno |
| T05.2 | Planirana vremena po stajalištu | 3 | T04.5, T05.1 | Svako stajalište smjera ima jedno vrijeme — urađeno |
| T05.3 | Dodjela, nastaje trip scheduled | 3 | T04.1, T04.2, T05.1 | Jedan polazak, jedna dodjela — urađeno |
| T05.4 | Preklop R3–R5 u transakciji, 409 | 4 | T05.3 | Primjer ispod prolazi test — urađeno |
| T05.5 | Poruka na formi: koji resurs | 1 | T05.4 | Vidi se autobus ili vozač — urađeno |
| T05.6 | Otkaz oslobađa interval, R16 | 2 | T05.4 | Otkazan polazak više ne blokira — urađeno |

Primjer preklopa za T05.4:

| Polazak | Interval | Autobus | Vozač | Ishod |
| --- | --- | --- | --- | --- |
| P1 | 08:00–08:40 | DEMO-01 | Vozač 1 | snimljen |
| P2 | 08:20–09:00 | DEMO-01 | Vozač 2 | odbijen, isti autobus |
| P3 | 08:20–09:00 | DEMO-02 | Vozač 1 | odbijen, isti vozač |
| P4 | 08:40–09:20 | DEMO-01 | Vozač 2 | snimljen, granica se dodiruje |
| P5 | 09:00–09:40 | DEMO-02 | Vozač 2 | snimljen |

### Faza 6 — vožnja (8 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T06.1 | Vozač vidi samo svoje polaske | 2 | T03.2, T05.3 | Tuđi polazak nije u listi ni na direktnoj ruti — urađeno |
| T06.2 | Početak, status active, kašnjenje | 2 | T06.1 | started_at i delay_seconds su upisani — urađeno |
| T06.3 | Završetak | 2 | T06.2 | Status completed, ended_at postoji — urađeno |
| T06.4 | GPS samo uz aktivnu vožnju tog autobusa | 2 | T01.2, T06.2 | Prije početka i poslije kraja prijem je 422 — urađeno |

### Faza 7 — putnik (12 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T07.1 | Javni API linija, stajališta i polazaka | 3 | T05.2 | Otkazan polazak nije u odgovoru — urađeno |
| T07.2 | Javni DTO bez privatnih polja, R9 | 1 | T07.1 | U JSON-u nema driver, email, phone, token — urađeno |
| T07.3 | Putnička stranica | 3 | T07.1 | Na 390 px red je čitljiv — urađeno |
| T07.4 | Karta aktivnih autobusa | 3 | T06.4, T07.1 | Svježa tačka ima marker — urađeno |
| T07.5 | Prag 90 s i skidanje nakon završetka | 2 | T07.4, T06.3 | Stara tačka i završena vožnja nemaju marker, imaju poruku — urađeno |

### Faza 8 — raspored i izvještaj (10 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T08.1 | Dnevni raspored | 3 | T05.3 | Dan pokazuje oba polaska linije A |
| T08.2 | Pregled jedne vožnje | 3 | T06.3 | Plan, start, kraj, broj tačaka |
| T08.3 | CSV za datum | 2 | T08.2 | Fajl ima kolone iz API tabele |
| T08.4 | Natpis kašnjenja samo za pozitivan delay | 2 | T06.2, T08.2 | Raniji polazak nema natpis kašnjenja na stajalištima |

### Faza 9 — pouzdanost (8 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T09.1 | Limit na javnim rutama, prijavi i prijemu | 2 | T07.1, T01.2 | Prekoračenje vraća 429 |
| T09.2 | Dupli paket istog uređaja i recorded_at | 2 | T06.4 | Jedan red, drugi odgovor je uspjeh |
| T09.3 | Koordinata van raspona i buduće vrijeme | 2 | T06.4 | Loš paket ne pravi red |
| T09.4 | Helmet, CORS, validacija DTO | 2 | T00.2 | Tuđe porijeklo ne prolazi. Tijelo bez lat ne prolazi |

### Faza 10 — testovi (12 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T10.1 | Automatske probe matrice | 8 | faze 7–9 | Šest prijemnih proba ima očekivani ishod |
| T10.2 | Izvještaj: očekivano, stvarno, status, način | 4 | T10.1 | Svaki red ima zapis. Simulator je označen |

Šest proba: kontrola mete (2 linije, 5+ stajališta, 3 autobusa, sequence od 1), tekstualni raspored (preklop i granica 08:40), GPS prijem (simulator označen; telefon je T12.2), aktivacija i završetak, putnički pregled (90 s, nema vozača), veza i prava (javni JSON, tuđi polazak, uređaj bez tokena).

U istom budžetu faze 10, van tih šest: dupli paket, koordinata van raspona, ponovno slanje nakon prekida, otkaz koji više ne blokira, dispečerovo prisilno zatvaranje.

Šablon reda: identifikator, očekivano, stvarno, status (prošao / pao / blokiran), način (automatski test, ručno na telefonu, pregled JSON-a).

### Faza 11 — predaja na papiru (10 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T11.1 | Uputstvo instalacije bez tajni | 2 | T00.4 | README diže bazu, migraciju, seed, API i web |
| T11.2 | Uputstva za dispečera, vozača i putnika | 3 | faze 4–8 | Po jedan scenario, s demonstracijskim nalozima |
| T11.3 | Poznata ograničenja, odvojena od onoga što prototip radi | 2 | — | Lista je u predaji |
| T11.4 | Scenarij demonstracije i šablon dnevnika | 3 | T10.2 | Demo ide redom ispod. Dnevnik ima datum, sate i šta je urađeno |

Poznata ograničenja koja predaja ponavlja: jedan prevoznik i ručni raspored; nema karata, navigacije, map-matchinga ni procjene dolaska; nema GTFS-a; browser na zaključanom telefonu nije tragač; javni OSM tile server je samo za rijetku demonstraciju; kašnjenje samo na polasku; namjenski tracker nije dio prototipa.

### Faza 12 — zatvaranje (10 h)

| ID | Zadatak | h | Zavisi | Gotovo kad |
| --- | --- | ---: | --- | --- |
| T12.1 | Ispravke nakon mentorovog pregleda | 6 | T11 | Primjedbe su zatvorene ili upisane kao poznato ograničenje |
| T12.2 | Proba jednim telefonom u šetnji koju mentor odobri | 4 | T06.4, T07.4 | Tačke imaju source=device, vide se na karti, nestanu nakon završetka |

## Red demonstracije

1. Prijava dispečera. Dvije linije, sedam stajališta, tri autobusa.
2. Pokušaj preklopa i prihvaćena dodjela na granici intervala.
3. Prijava vozača, početak vožnje.
4. Simulator ili telefon. Marker na obje karte. Oznaka ako je simulator.
5. Mjerenje starije od 90 s: marker nestaje, poruka i red vožnje ostaju.
6. Završetak. Javna karta nema taj autobus. CSV pokazuje kašnjenje pri polasku.
7. Javni JSON: nema polja vozača.

## Sljedeći task

T08.1 — dnevni raspored.
