import { useEffect, useState } from "react";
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

type Latest = {
  busCode: string;
  deviceName: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
  source: "device" | "simulator";
};

const ZENICA: [number, number] = [44.2034, 17.9078];

function Recenter({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([latitude, longitude]);
  }, [latitude, longitude, map]);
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
  const [latest, setLatest] = useState<Latest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetch("/api/tracking/latest")
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return (await response.json()) as Latest | null;
        })
        .then((payload) => {
          if (!cancelled) {
            setLatest(payload);
            setError(null);
          }
        })
        .catch((caught: unknown) => {
          if (!cancelled) {
            setError(caught instanceof Error ? caught.message : "API nije dostupan");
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

  const center: [number, number] = latest
    ? [latest.latitude, latest.longitude]
    : ZENICA;

  return (
    <main className="flex h-dvh flex-col bg-paper text-ink">
      <DemoTraka />
      <div className="relative min-h-0 flex-1">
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
          {latest ? <Recenter latitude={latest.latitude} longitude={latest.longitude} /> : null}
          {latest ? (
            <CircleMarker
              center={[latest.latitude, latest.longitude]}
              radius={11}
              pathOptions={{
                color: "#16303a",
                weight: 2,
                fillColor: "#c4622d",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <strong>{latest.busCode}</strong>
                <br />
                {latest.latitude.toFixed(6)}, {latest.longitude.toFixed(6)}
              </Popup>
            </CircleMarker>
          ) : null}
        </MapContainer>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] p-3 sm:p-4">
          <div className="pointer-events-auto mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xl rounded-2xl border border-white/70 bg-paper/92 p-4 shadow-[0_18px_50px_rgb(16_36_44_/_0.16)] backdrop-blur">
              <BrandMark />
              <h1 className="mt-3 font-display text-2xl">Javna karta</h1>
              {latest ? (
                <div className="mt-3 space-y-2">
                  <p className="text-sm text-navy/80">
                    {latest.busCode} · {latest.deviceName}
                  </p>
                  <p className="text-sm text-navy/70">
                    {new Date(latest.recordedAt).toLocaleString("bs-BA")}
                  </p>
                  {latest.source === "simulator" ? (
                    <p className="inline-flex rounded-full bg-[#f6e4d4] px-2.5 py-1 text-xs font-semibold text-[#6d3a1c]">
                      Demonstracijska lokacija
                    </p>
                  ) : (
                    <p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                      Uživo s uređaja
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-navy/70">
                  {error ?? "Nema primljene tačke. Pošalji OsmAnd zahtjev, simulator ili sačekaj uređaj."}
                </p>
              )}
            </div>

            <Link
              to={user ? homeFor(user.role) : "/prijava"}
              className="self-start rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-ink"
            >
              {user ? user.name : "Prijava"}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
