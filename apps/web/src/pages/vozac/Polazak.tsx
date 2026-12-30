import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

type StopTime = {
  sequence: number;
  name: string;
  plannedTime: string;
};

type Departure = {
  id: string;
  directionName: string;
  lineCode: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
  status: string;
  stopTimes: StopTime[];
  assignment: {
    busCode: string;
    driverCode: string;
    driverName: string;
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

export function VozacPolazak() {
  const { id } = useParams();
  const [departure, setDeparture] = useState<Departure | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) {
      setError("Polazak nije pronađen");
      return;
    }
    api<Departure>(`/api/driver/departures/${id}`)
      .then(setDeparture)
      .catch((caught: unknown) => {
        if (caught instanceof ApiError && caught.status === 403) {
          setError("Ovaj polazak nije tvoj.");
          return;
        }
        setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
      });
  }, [id]);

  async function startTrip() {
    if (!departure?.trip) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await api<Departure>(
        `/api/driver/trips/${departure.trip.id}/start`,
        { method: "POST" },
      );
      setDeparture(updated);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Početak nije uspio");
    } finally {
      setBusy(false);
    }
  }

  async function finishTrip() {
    if (!departure?.trip) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await api<Departure>(
        `/api/driver/trips/${departure.trip.id}/finish`,
        { method: "POST" },
      );
      setDeparture(updated);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Završetak nije uspio");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell eyebrow="Vozač" title="Polazak">
      <Link
        to="/vozac"
        className="inline-flex rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
      >
        Nazad na listu
      </Link>
      {error ? (
        <p className="mt-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}
      {departure ? (
        <article className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]">
          <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
            Linija {departure.lineCode}
          </p>
          <h2 className="mt-1 font-display text-2xl">{departure.directionName}</h2>
          <p className="mt-3 text-sm text-navy/70">
            {departure.serviceDate} · {timeSarajevo(departure.plannedStart)}–
            {timeSarajevo(departure.plannedEnd)}
          </p>
          <p className="mt-1 text-sm text-navy/70">
            {departure.assignment
              ? `${departure.assignment.busCode} · ${departure.assignment.driverCode}`
              : "Nema dodjele."}
            {departure.trip ? ` · vožnja ${departure.trip.status}` : ""}
            {departure.status === "cancelled" ? " · otkazan" : ""}
          </p>
          {departure.trip?.startedAt ? (
            <p className="mt-1 text-sm text-navy/70">
              Početak {timeSarajevo(departure.trip.startedAt)}
              {departure.trip.endedAt
                ? ` · kraj ${timeSarajevo(departure.trip.endedAt)}`
                : ""}
              {departure.trip.departureDelaySeconds !== null
                ? ` · kašnjenje ${departure.trip.departureDelaySeconds} s`
                : ""}
            </p>
          ) : null}
          <p className="mt-3 text-sm text-navy/70">
            {departure.stopTimes.length === 0
              ? "Nema vremena po stajalištu."
              : departure.stopTimes
                  .map((item) => `${item.name} ${timeSarajevo(item.plannedTime)}`)
                  .join(" · ")}
          </p>
          {departure.trip?.status === "scheduled" &&
          departure.status !== "cancelled" ? (
            <button
              className="mt-5 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark disabled:opacity-60"
              type="button"
              disabled={busy}
              onClick={() => void startTrip()}
            >
              {busy ? "Pokretanje…" : "Počni vožnju"}
            </button>
          ) : null}
          {departure.trip?.status === "active" ? (
            <button
              className="mt-5 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark disabled:opacity-60"
              type="button"
              disabled={busy}
              onClick={() => void finishTrip()}
            >
              {busy ? "Završavanje…" : "Završi vožnju"}
            </button>
          ) : null}
        </article>
      ) : null}
    </AppShell>
  );
}
