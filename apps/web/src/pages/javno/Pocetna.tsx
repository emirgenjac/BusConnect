import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { homeFor, useAuth } from "../../auth";
import { BrandMark } from "../../components/BrandMark";
import { DemoTraka } from "../../components/DemoTraka";

type Direction = {
  id: string;
  name: string;
};

type Line = {
  id: string;
  code: string;
  name: string;
  directions: Direction[];
};

type Stop = {
  id: string;
  code: string;
  name: string;
};

type StopTime = {
  sequence: number;
  stopId: string;
  code: string;
  name: string;
  plannedTime: string;
};

type Departure = {
  id: string;
  lineCode: string;
  lineName: string;
  directionName: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
  stopTimes: StopTime[];
};

type ActiveBus = {
  busCode: string;
  lineCode: string;
  lineName: string;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  source: "device" | "simulator" | null;
  fresh: boolean;
};

const ZENICA: [number, number] = [44.2034, 17.9078];

function todaySarajevo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Sarajevo",
  }).format(new Date());
}

function timeSarajevo(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sarajevo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function FitActive({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0]);
      return;
    }
    if (points.length > 1) {
      map.fitBounds(points, { padding: [36, 36] });
    }
  }, [map, points]);
  return null;
}

function MapSize() {
  const map = useMap();
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => map.invalidateSize());
    return () => window.cancelAnimationFrame(frame);
  }, [map]);
  return null;
}

export function Pocetna() {
  const { user } = useAuth();
  const [date, setDate] = useState(todaySarajevo);
  const [mode, setMode] = useState<"line" | "stop">("line");
  const [lines, setLines] = useState<Line[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [lineId, setLineId] = useState("");
  const [stopId, setStopId] = useState("");
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [activeBuses, setActiveBuses] = useState<ActiveBus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/public/lines").then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as Line[];
      }),
      fetch("/api/public/stops").then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as Stop[];
      }),
    ])
      .then(([lineList, stopList]) => {
        setLines(lineList);
        setStops(stopList);
        setLineId((current) => current || lineList[0]?.id || "");
        setStopId((current) => current || stopList[0]?.id || "");
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Javni API nije dostupan");
      });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ date });
    if (mode === "line" && lineId) {
      params.set("lineId", lineId);
    }
    if (mode === "stop" && stopId) {
      params.set("stopId", stopId);
    }
    if ((mode === "line" && !lineId) || (mode === "stop" && !stopId)) {
      return;
    }
    fetch(`/api/public/departures?${params.toString()}`)
      .then(async (response) => {
        if (!response.ok) {
          const payload = (await response.json()) as { message?: string };
          throw new Error(payload.message ?? `HTTP ${response.status}`);
        }
        return (await response.json()) as Departure[];
      })
      .then((payload) => {
        setDepartures(payload);
        setError(null);
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Red vožnje nije učitan");
      });
  }, [date, mode, lineId, stopId]);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetch("/api/public/active-buses")
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return (await response.json()) as ActiveBus[];
        })
        .then((payload) => {
          if (!cancelled) {
            setActiveBuses(payload);
            setMapError(null);
          }
        })
        .catch((caught: unknown) => {
          if (!cancelled) {
            setMapError(caught instanceof Error ? caught.message : "API nije dostupan");
          }
        });
    };

    load();
    const timer = window.setInterval(load, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const selectedLabel = useMemo(() => {
    if (mode === "line") {
      const line = lines.find((item) => item.id === lineId);
      return line ? `Linija ${line.code}` : "Linija";
    }
    const stop = stops.find((item) => item.id === stopId);
    return stop ? stop.name : "Stajalište";
  }, [mode, lines, stops, lineId, stopId]);

  const markedBuses = useMemo(
    () =>
      activeBuses.filter(
        (bus): bus is ActiveBus & { latitude: number; longitude: number } =>
          bus.latitude !== null && bus.longitude !== null,
      ),
    [activeBuses],
  );
  const markerPoints = useMemo(
    () =>
      markedBuses.map(
        (bus) => [bus.latitude, bus.longitude] as [number, number],
      ),
    [markedBuses],
  );
  const center: [number, number] = markerPoints[0] ?? ZENICA;

  return (
    <main className="min-h-dvh bg-paper text-ink">
      <DemoTraka />
      <header className="border-b border-line/80 bg-white/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <BrandMark />
          <Link
            to={user ? homeFor(user.role) : "/prijava"}
            className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-ink"
          >
            {user ? user.name : "Prijava"}
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-copper uppercase">
          Putnik
        </p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl">Red vožnje</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-navy/70">
          Izaberi liniju ili stajalište i datum. Otkazani polasci nisu u redu.
        </p>

        <section className="mt-5 rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Datum
              <input
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
            <fieldset className="text-sm font-medium">
              <legend>Pregled</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    mode === "line"
                      ? "bg-navy text-white"
                      : "border border-line bg-paper"
                  }`}
                  type="button"
                  onClick={() => setMode("line")}
                >
                  Linija
                </button>
                <button
                  className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    mode === "stop"
                      ? "bg-navy text-white"
                      : "border border-line bg-paper"
                  }`}
                  type="button"
                  onClick={() => setMode("stop")}
                >
                  Stajalište
                </button>
              </div>
            </fieldset>
          </div>
          {mode === "line" ? (
            <label className="mt-3 block text-sm font-medium">
              Linija
              <select
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={lineId}
                onChange={(event) => setLineId(event.target.value)}
              >
                {lines.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.code} · {line.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="mt-3 block text-sm font-medium">
              Stajalište
              <select
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={stopId}
                onChange={(event) => setStopId(event.target.value)}
              >
                {stops.map((stop) => (
                  <option key={stop.id} value={stop.id}>
                    {stop.code} · {stop.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        {error ? (
          <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
        ) : null}

        <section className="mt-6">
          <h2 className="font-display text-2xl">
            {selectedLabel} · {date}
          </h2>
          <div className="mt-4 space-y-3">
            {departures.length === 0 ? (
              <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-navy/70">
                Nema polazaka za izabrani pregled.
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
                  <h3 className="mt-1 font-display text-2xl leading-tight">
                    {departure.directionName}
                  </h3>
                  <p className="mt-2 text-base font-semibold">
                    {timeSarajevo(departure.plannedStart)}–
                    {timeSarajevo(departure.plannedEnd)}
                  </p>
                  <ol className="mt-3 space-y-2">
                    {departure.stopTimes.length === 0 ? (
                      <li className="text-sm text-navy/70">Nema vremena po stajalištu.</li>
                    ) : (
                      departure.stopTimes.map((item) => (
                        <li
                          key={`${departure.id}-${item.stopId}`}
                          className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2 text-sm last:border-b-0 last:pb-0"
                        >
                          <span className="min-w-0 break-words">
                            {item.sequence}. {item.name}
                          </span>
                          <span className="shrink-0 font-semibold">
                            {timeSarajevo(item.plannedTime)}
                          </span>
                        </li>
                      ))
                    )}
                  </ol>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="relative mt-4 h-[70dvh] min-h-[320px] border-t border-line">
        <MapContainer
          center={center}
          zoom={14}
          className="h-full w-full"
          scrollWheelZoom
          zoomControl={false}
        >
          <ZoomControl position="bottomleft" />
          <MapSize />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {markerPoints.length > 0 ? <FitActive points={markerPoints} /> : null}
          {markedBuses.map((bus) => (
            <CircleMarker
              key={bus.busCode}
              center={[bus.latitude, bus.longitude]}
              radius={11}
              pathOptions={{
                color: "#16303a",
                weight: 2,
                fillColor: "#c4622d",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <strong>
                  Linija {bus.lineCode} · {bus.busCode}
                </strong>
                <br />
                {bus.recordedAt
                  ? new Date(bus.recordedAt).toLocaleString("bs-BA")
                  : ""}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] p-3">
          <div className="pointer-events-auto max-w-xl rounded-2xl border border-white/70 bg-paper/92 p-4 shadow-[0_18px_50px_rgb(16_36_44_/_0.16)] backdrop-blur">
            <h2 className="font-display text-2xl">Aktivni autobusi</h2>
            {activeBuses.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {activeBuses.map((bus) => (
                  <li key={bus.busCode} className="space-y-1">
                    <p className="text-sm text-navy/80">
                      Linija {bus.lineCode} · {bus.busCode}
                    </p>
                    {bus.fresh && bus.recordedAt ? (
                      <>
                        <p className="text-sm text-navy/70">
                          {new Date(bus.recordedAt).toLocaleString("bs-BA")}
                        </p>
                        {bus.source === "simulator" ? (
                          <p className="inline-flex rounded-full bg-[#f6e4d4] px-2.5 py-1 text-xs font-semibold text-[#6d3a1c]">
                            Demonstracijska lokacija
                          </p>
                        ) : (
                          <p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                            Uživo s uređaja
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm leading-6 text-navy/70">
                        Svježe lokacije nema.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm leading-6 text-navy/70">
                {mapError ?? "Nema aktivnog autobusa. Svježe lokacije nema."}
              </p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
