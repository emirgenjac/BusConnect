import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../../api";
import { useAuth } from "../../auth";
import { AppShell } from "../../components/AppShell";

type Departure = {
  id: string;
  directionName: string;
  lineCode: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
  status: string;
  assignment: {
    busCode: string;
    driverCode: string;
  } | null;
  trip: {
    id: string;
    status: string;
    startedAt: string | null;
    endedAt: string | null;
    departureDelaySeconds: number | null;
  } | null;
};

function timeSarajevo(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sarajevo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function VozacPocetna() {
  const { user } = useAuth();
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [probe, setProbe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Departure[]>("/api/driver/departures")
      .then(setDepartures)
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
      });
  }, []);

  async function checkCatalog() {
    try {
      await api("/api/buses");
      setProbe("Šifrarnik je neočekivano dostupan.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        setProbe("Šifrarnik je zatvoren za vozača (403).");
        return;
      }
      setProbe(caught instanceof Error ? caught.message : "Provjera nije uspjela");
    }
  }

  return (
    <AppShell eyebrow="Vozač" title={`Zdravo, ${user?.name ?? ""}`}>
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-3xl bg-navy p-6 text-white sm:p-8">
          <p className="text-xs font-semibold tracking-[0.18em] text-sand/70 uppercase">
            Tokom vožnje
          </p>
          <h2 className="mt-3 font-display text-3xl leading-tight">
            Ekran nije potreban dok autobus ide.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/75">
            Potvrdi početak i kraj kad staneš. Lokaciju šalje uređaj ili
            simulator. Ovdje su samo polasci na kojima si dodijeljen.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-full bg-copper px-4 py-2 text-sm font-semibold text-white hover:bg-copper-dark"
          >
            Otvori javnu kartu
          </Link>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6">
          <h2 className="font-display text-2xl">Pristup</h2>
          <p className="mt-2 text-sm leading-6 text-navy/70">
            Vozač vidi samo svoje polaske. Šifrarnik autobusa ostaje kod
            dispečera.
          </p>
          <button
            className="mt-5 rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-sand"
            type="button"
            onClick={() => void checkCatalog()}
          >
            Provjeri pristup šifrarniku
          </button>
          {probe ? (
            <p className="mt-4 rounded-xl bg-sand px-3 py-2 text-sm text-navy">{probe}</p>
          ) : null}
        </section>
      </div>

      <section className="mt-8">
        <h2 className="font-display text-2xl">Moji polasci</h2>
        <p className="mt-1 text-sm text-navy/70">
          Tuđi polazak nije u ovoj listi. Direktna ruta na tuđi polazak vraća 403.
        </p>
        <div className="mt-4 space-y-3">
          {departures.length === 0 ? (
            <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-navy/70">
              Nema dodijeljenih polazaka.
            </p>
          ) : (
            departures.map((departure) => (
              <article
                key={departure.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
              >
                <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
                  Linija {departure.lineCode}
                </p>
                <h3 className="mt-1 font-display text-2xl">{departure.directionName}</h3>
                <p className="mt-3 text-sm text-navy/70">
                  {departure.serviceDate} · {timeSarajevo(departure.plannedStart)}–
                  {timeSarajevo(departure.plannedEnd)}
                </p>
                <p className="mt-1 text-sm text-navy/70">
                  {departure.assignment?.busCode ?? "Nema autobusa"}
                  {departure.trip ? ` · vožnja ${departure.trip.status}` : ""}
                  {departure.status === "cancelled" ? " · otkazan" : ""}
                  {departure.trip?.departureDelaySeconds !== null &&
                  departure.trip?.departureDelaySeconds !== undefined
                    ? ` · kašnjenje ${departure.trip.departureDelaySeconds} s`
                    : ""}
                </p>
                <Link
                  className="mt-4 inline-flex rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                  to={`/vozac/polasci/${departure.id}`}
                >
                  Otvori
                </Link>
              </article>
            ))
          )}
        </div>
      </section>
    </AppShell>
  );
}
