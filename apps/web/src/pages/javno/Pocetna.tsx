import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Latest = {
  busCode: string;
  deviceName: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
  source: "device" | "simulator";
};

const SARAJEVO: [number, number] = [43.8563, 18.4131];

function Recenter({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([latitude, longitude]);
  }, [latitude, longitude, map]);
  return null;
}

export function Pocetna() {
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
    : SARAJEVO;

  return (
    <main className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <p className="text-xs font-semibold tracking-wide text-amber-800">STEM LABS</p>
        <h1 className="text-xl font-semibold">BusConnect — GPS spike</h1>
        <p className="mt-1 text-sm text-slate-600">
          {latest
            ? `${latest.busCode} · ${latest.deviceName} · ${new Date(latest.recordedAt).toLocaleString("bs-BA")}${
                latest.source === "simulator" ? " · demonstracijska lokacija" : ""
              }`
            : (error ?? "Nema primljene tačke. Pošalji OsmAnd zahtjev, simulator ili sačekaj uređaj.")}
        </p>
      </header>
      <div className="min-h-0 flex-1">
        <MapContainer
          center={center}
          zoom={14}
          className="h-[calc(100vh-6.5rem)] w-full"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {latest ? <Recenter latitude={latest.latitude} longitude={latest.longitude} /> : null}
          {latest ? (
            <CircleMarker
              center={[latest.latitude, latest.longitude]}
              radius={10}
              pathOptions={{ color: "#16303a", fillColor: "#c4622d", fillOpacity: 0.9 }}
            >
              <Popup>
                {latest.busCode}
                <br />
                {latest.latitude.toFixed(6)}, {latest.longitude.toFixed(6)}
              </Popup>
            </CircleMarker>
          ) : null}
        </MapContainer>
      </div>
    </main>
  );
}
