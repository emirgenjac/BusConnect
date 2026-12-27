import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type MapStop = {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  sequence?: number;
};

const ZENICA: [number, number] = [44.2034, 17.9078];

function MapSize() {
  const map = useMap();
  useEffect(() => {
    const refresh = () => map.invalidateSize();
    const frame = window.requestAnimationFrame(refresh);
    window.addEventListener("resize", refresh);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", refresh);
    };
  }, [map]);
  return null;
}

function FitStops({ stops }: { stops: MapStop[] }) {
  const map = useMap();
  const fitKey = stops
    .map((stop) => `${stop.id}:${stop.latitude}:${stop.longitude}`)
    .join("|");
  useEffect(() => {
    if (stops.length === 0) {
      map.setView(ZENICA, 14);
      return;
    }
    if (stops.length === 1) {
      map.setView([stops[0].latitude, stops[0].longitude], 15);
      return;
    }
    map.fitBounds(
      stops.map((stop) => [stop.latitude, stop.longitude]),
      { padding: [28, 28] },
    );
  }, [fitKey, map]);
  return null;
}

export function StopMap({
  stops,
  emptyText = "Nema stajališta za kartu.",
}: {
  stops: MapStop[];
  emptyText?: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]">
      <div className="h-80">
        <MapContainer
          center={ZENICA}
          zoom={14}
          className="h-full w-full"
          scrollWheelZoom
          zoomControl={false}
        >
          <ZoomControl position="bottomleft" />
          <MapSize />
          <FitStops stops={stops} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {stops.map((stop) => (
            <CircleMarker
              key={stop.id}
              center={[stop.latitude, stop.longitude]}
              radius={10}
              pathOptions={{
                color: "#16303a",
                weight: 2,
                fillColor: "#c4622d",
                fillOpacity: 0.95,
              }}
            >
              <Tooltip permanent direction="top" offset={[0, -8]}>
                {stop.sequence ? `${stop.sequence}. ${stop.name}` : stop.name}
              </Tooltip>
              <Popup>
                <strong>{stop.name}</strong>
                <br />
                {stop.code}
                <br />
                {stop.latitude.toFixed(6)}, {stop.longitude.toFixed(6)}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      {stops.length === 0 ? (
        <p className="border-t border-line px-4 py-2 text-sm text-navy/70">{emptyText}</p>
      ) : (
        <p className="border-t border-line px-4 py-2 text-xs text-navy/60">
          © OpenStreetMap contributors
        </p>
      )}
    </div>
  );
}
