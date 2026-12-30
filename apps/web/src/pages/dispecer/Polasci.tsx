import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

type DirectionOption = {
  id: string;
  name: string;
  lineCode: string;
  lineName: string;
};

type DirectionStop = {
  id: string;
  stopId: string;
  sequence: number;
  code: string;
  name: string;
};

type DirectionStops = {
  directionId: string;
  stops: DirectionStop[];
};

type StopTime = {
  directionStopId: string;
  sequence: number;
  code: string;
  name: string;
  plannedTime: string;
};

type Assignment = {
  id: string;
  busId: string;
  busCode: string;
  driverId: string;
  driverCode: string;
  driverName: string;
};

type Trip = {
  id: string;
  status: string;
  startedAt: string | null;
  endedAt: string | null;
  departureDelaySeconds: number | null;
};

type Departure = {
  id: string;
  directionId: string;
  directionName: string;
  lineCode: string;
  lineName: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
  status: string;
  stopTimes: StopTime[];
  assignment: Assignment | null;
  trip: Trip | null;
};

type BusOption = {
  id: string;
  code: string;
  active: boolean;
};

type DriverOption = {
  id: string;
  code: string;
  name: string;
  active: boolean;
};

type DepartureForm = {
  directionId: string;
  serviceDate: string;
  plannedStart: string;
  plannedEnd: string;
};

type TimeDraft = {
  directionStopId: string;
  sequence: number;
  code: string;
  name: string;
  plannedTime: string;
};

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

function emptyForm(directionId: string, serviceDate: string): DepartureForm {
  return {
    directionId,
    serviceDate,
    plannedStart: "08:00",
    plannedEnd: "08:40",
  };
}

export function Polasci() {
  const [date, setDate] = useState(todaySarajevo);
  const [directions, setDirections] = useState<DirectionOption[]>([]);
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [form, setForm] = useState<DepartureForm>(emptyForm("", todaySarajevo()));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [timesDeparture, setTimesDeparture] = useState<Departure | null>(null);
  const [timeDrafts, setTimeDrafts] = useState<TimeDraft[]>([]);
  const [assignDeparture, setAssignDeparture] = useState<Departure | null>(null);
  const [buses, setBuses] = useState<BusOption[]>([]);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [busId, setBusId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [overlapResource, setOverlapResource] = useState<"bus" | "driver" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(nextDate = date) {
    const [list, dirs, busList, driverList] = await Promise.all([
      api<Departure[]>(`/api/departures?date=${nextDate}`),
      api<DirectionOption[]>("/api/directions"),
      api<BusOption[]>("/api/buses"),
      api<DriverOption[]>("/api/drivers"),
    ]);
    setDepartures(list);
    setDirections(dirs);
    setBuses(busList.filter((bus) => bus.active));
    setDrivers(driverList.filter((driver) => driver.active));
    setForm((current) => ({
      ...current,
      directionId: current.directionId || dirs[0]?.id || "",
      serviceDate: current.serviceDate || nextDate,
    }));
    return list;
  }

  useEffect(() => {
    load(date).catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
    });
  }, [date]);

  function startEdit(departure: Departure) {
    setEditingId(departure.id);
    setForm({
      directionId: departure.directionId,
      serviceDate: departure.serviceDate,
      plannedStart: timeSarajevo(departure.plannedStart),
      plannedEnd: timeSarajevo(departure.plannedEnd),
    });
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm(directions[0]?.id ?? "", date));
  }

  async function openTimes(departure: Departure) {
    setError(null);
    try {
      const payload = await api<DirectionStops>(
        `/api/directions/${departure.directionId}/stops`,
      );
      const existing = new Map(
        departure.stopTimes.map((item) => [item.directionStopId, item.plannedTime]),
      );
      setTimesDeparture(departure);
      setTimeDrafts(
        payload.stops.map((stop, index) => ({
          directionStopId: stop.id,
          sequence: stop.sequence,
          code: stop.code,
          name: stop.name,
          plannedTime: existing.has(stop.id)
            ? timeSarajevo(existing.get(stop.id) as string)
            : index === 0
              ? timeSarajevo(departure.plannedStart)
              : index === payload.stops.length - 1
                ? timeSarajevo(departure.plannedEnd)
                : "",
        })),
      );
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Vremena nisu učitana");
    }
  }

  async function saveTimes(event: FormEvent) {
    event.preventDefault();
    if (!timesDeparture) {
      return;
    }
    setError(null);
    try {
      await api(`/api/departures/${timesDeparture.id}/stop-times`, {
        method: "PUT",
        body: JSON.stringify({
          stopTimes: timeDrafts.map((item) => ({
            directionStopId: item.directionStopId,
            plannedTime: item.plannedTime,
          })),
        }),
      });
      const list = await load(timesDeparture.serviceDate);
      const refreshed = list.find((item) => item.id === timesDeparture.id) ?? null;
      setTimesDeparture(refreshed);
      if (refreshed) {
        await openTimes(refreshed);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Vremena nisu snimljena");
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.plannedEnd <= form.plannedStart) {
      setError("Kraj mora biti poslije početka");
      return;
    }
    try {
      const saved = editingId
        ? await api<Departure>(`/api/departures/${editingId}`, {
            method: "PATCH",
            body: JSON.stringify(form),
          })
        : await api<Departure>("/api/departures", {
            method: "POST",
            body: JSON.stringify(form),
          });
      const savedDate = form.serviceDate;
      resetForm();
      setDate(savedDate);
      await load(savedDate);
      if (!editingId) {
        await openTimes(saved);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Polazak nije snimljen");
    }
  }

  function overlapLabel(resource: "bus" | "driver") {
    if (resource === "bus") {
      const bus = buses.find((item) => item.id === busId);
      return bus ? `Autobus ${bus.code}` : "Autobus";
    }
    const driver = drivers.find((item) => item.id === driverId);
    return driver ? `Vozač ${driver.code}` : "Vozač";
  }

  function openAssign(departure: Departure) {
    setAssignDeparture(departure);
    setBusId(buses[0]?.id ?? "");
    setDriverId(drivers[0]?.id ?? "");
    setOverlapResource(null);
    setError(null);
  }

  async function saveAssign(event: FormEvent) {
    event.preventDefault();
    if (!assignDeparture) {
      return;
    }
    setError(null);
    setOverlapResource(null);
    try {
      await api(`/api/departures/${assignDeparture.id}/assignment`, {
        method: "POST",
        body: JSON.stringify({ busId, driverId }),
      });
      setAssignDeparture(null);
      await load(assignDeparture.serviceDate);
    } catch (caught) {
      const resource =
        caught instanceof ApiError &&
        caught.body &&
        typeof caught.body === "object" &&
        "resource" in caught.body &&
        (caught.body.resource === "bus" || caught.body.resource === "driver")
          ? caught.body.resource
          : null;
      if (resource) {
        setOverlapResource(resource);
        return;
      }
      setError(caught instanceof ApiError ? caught.message : "Dodjela nije snimljena");
    }
  }

  function canCancel(departure: Departure) {
    return (
      departure.status !== "cancelled" &&
      (!departure.trip || departure.trip.status === "scheduled")
    );
  }

  async function onCancel(departure: Departure) {
    if (
      !window.confirm(
        `Otkazati polazak ${timeSarajevo(departure.plannedStart)}? Interval se oslobađa.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await api(`/api/departures/${departure.id}/cancel`, { method: "POST" });
      if (editingId === departure.id) {
        resetForm();
      }
      if (timesDeparture?.id === departure.id) {
        setTimesDeparture(null);
        setTimeDrafts([]);
      }
      if (assignDeparture?.id === departure.id) {
        setAssignDeparture(null);
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Polazak nije otkazan");
    }
  }

  async function onDelete(departure: Departure) {
    if (!window.confirm(`Obrisati polazak ${timeSarajevo(departure.plannedStart)}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/departures/${departure.id}`, { method: "DELETE" });
      if (editingId === departure.id) {
        resetForm();
      }
      if (timesDeparture?.id === departure.id) {
        setTimesDeparture(null);
        setTimeDrafts([]);
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Polazak nije obrisan");
    }
  }

  return (
    <AppShell eyebrow="Dispečer" title="Polasci">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm text-navy/70">
              Polazak ima lokalni datum, početak i kraj. Svako stajalište smjera
              dobija jedno vrijeme. Prvo stajalište je jednako početku. Jedan
              polazak ima jednu dodjelu, uz vožnju scheduled.
            </p>
            <label className="text-sm font-medium">
              Datum
              <input
                className="mt-1.5 block rounded-xl border border-line bg-white px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
          </div>
          <div className="mt-4 space-y-3">
            {departures.length === 0 ? (
              <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-navy/70">
                Nema polazaka za izabrani datum.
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
                  <h2 className="mt-1 font-display text-2xl">{departure.directionName}</h2>
                  <p className="mt-3 text-sm text-navy/70">
                    {departure.serviceDate} · {timeSarajevo(departure.plannedStart)}–
                    {timeSarajevo(departure.plannedEnd)}
                  </p>
                  <p className="mt-1 text-sm text-navy/70">
                    {departure.stopTimes.length === 0
                      ? "Nema vremena po stajalištu."
                      : departure.stopTimes
                          .map((item) => `${item.name} ${timeSarajevo(item.plannedTime)}`)
                          .join(" · ")}
                  </p>
                  <p className="mt-1 text-sm text-navy/70">
                    {departure.assignment
                      ? `${departure.assignment.busCode} · ${departure.assignment.driverCode} ${departure.assignment.driverName}`
                      : "Nema dodjele."}
                    {departure.trip ? ` · vožnja ${departure.trip.status}` : ""}
                    {departure.trip?.departureDelaySeconds !== null &&
                    departure.trip?.departureDelaySeconds !== undefined
                      ? ` · kašnjenje ${departure.trip.departureDelaySeconds} s`
                      : ""}
                    {departure.status === "cancelled" ? " · otkazan" : ""}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {departure.status === "cancelled" ? null : (
                      <button
                        className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                        type="button"
                        onClick={() => void openTimes(departure)}
                      >
                        Vremena
                      </button>
                    )}
                    {departure.assignment || departure.status === "cancelled" ? null : (
                      <button
                        className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                        type="button"
                        onClick={() => openAssign(departure)}
                      >
                        Dodjela
                      </button>
                    )}
                    {departure.status === "cancelled" ? null : (
                      <button
                        className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                        type="button"
                        onClick={() => startEdit(departure)}
                      >
                        Izmijeni
                      </button>
                    )}
                    {canCancel(departure) ? (
                      <button
                        className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                        type="button"
                        onClick={() => void onCancel(departure)}
                      >
                        Otkaži
                      </button>
                    ) : null}
                    <button
                      className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                      type="button"
                      onClick={() => void onDelete(departure)}
                    >
                      Obriši
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>

        <form
          className="h-fit rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
          onSubmit={onSave}
        >
          <h2 className="font-display text-2xl">
            {editingId ? "Izmjena polaska" : "Novi polazak"}
          </h2>
          <p className="mt-1 text-sm text-navy/70">
            Vrijeme je lokalno, zona Europe/Sarajevo.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Smjer
            <select
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={form.directionId}
              onChange={(event) =>
                setForm((current) => ({ ...current, directionId: event.target.value }))
              }
              required
            >
              {directions.map((direction) => (
                <option key={direction.id} value={direction.id}>
                  {direction.lineCode} · {direction.name}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm font-medium">
            Datum
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="date"
              value={form.serviceDate}
              onChange={(event) =>
                setForm((current) => ({ ...current, serviceDate: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Početak
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="time"
              value={form.plannedStart}
              onChange={(event) =>
                setForm((current) => ({ ...current, plannedStart: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Kraj
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="time"
              value={form.plannedEnd}
              onChange={(event) =>
                setForm((current) => ({ ...current, plannedEnd: event.target.value }))
              }
              required
            />
          </label>
          <div className="mt-5 flex gap-2">
            <button
              className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="submit"
            >
              {editingId ? "Sačuvaj izmjenu" : "Dodaj polazak"}
            </button>
            {editingId ? (
              <button
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand"
                type="button"
                onClick={resetForm}
              >
                Odustani
              </button>
            ) : null}
          </div>
        </form>
      </section>

      {timesDeparture ? (
        <form
          className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
          onSubmit={saveTimes}
        >
          <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
            Linija {timesDeparture.lineCode}
          </p>
          <h2 className="mt-1 font-display text-2xl">
            Vremena: {timesDeparture.directionName}
          </h2>
          <p className="mt-2 text-sm text-navy/70">
            {timesDeparture.serviceDate} · {timeSarajevo(timesDeparture.plannedStart)}–
            {timeSarajevo(timesDeparture.plannedEnd)}. Svako stajalište ima jedno
            vrijeme.
          </p>
          <div className="mt-4 space-y-3">
            {timeDrafts.map((item, index) => (
              <label key={item.directionStopId} className="block text-sm font-medium">
                {item.sequence}. {item.code} · {item.name}
                <input
                  className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                  type="time"
                  value={item.plannedTime}
                  onChange={(event) =>
                    setTimeDrafts((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index
                          ? { ...row, plannedTime: event.target.value }
                          : row,
                      ),
                    )
                  }
                  required
                />
              </label>
            ))}
          </div>
          <button
            className="mt-5 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
            type="submit"
          >
            Sačuvaj vremena
          </button>
        </form>
      ) : null}

      {assignDeparture ? (
        <form
          className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
          onSubmit={saveAssign}
        >
          <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
            Linija {assignDeparture.lineCode}
          </p>
          <h2 className="mt-1 font-display text-2xl">
            Dodjela: {assignDeparture.directionName}
          </h2>
          <p className="mt-2 text-sm text-navy/70">
            Jedan polazak ima jednu dodjelu. Uz dodjelu nastaje vožnja scheduled.
          </p>
          {overlapResource ? (
            <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
              Preklop: {overlapLabel(overlapResource)}. Isti resurs već ima
              polazak u tom intervalu.
            </p>
          ) : null}
          <label className="mt-5 block text-sm font-medium">
            Autobus
            <select
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={busId}
              onChange={(event) => {
                setBusId(event.target.value);
                setOverlapResource(null);
              }}
              required
            >
              {buses.map((bus) => (
                <option key={bus.id} value={bus.id}>
                  {bus.code}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm font-medium">
            Vozač
            <select
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={driverId}
              onChange={(event) => {
                setDriverId(event.target.value);
                setOverlapResource(null);
              }}
              required
            >
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.code} · {driver.name}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-5 flex gap-2">
            <button
              className="rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="submit"
            >
              Sačuvaj dodjelu
            </button>
            <button
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand"
              type="button"
              onClick={() => setAssignDeparture(null)}
            >
              Odustani
            </button>
          </div>
        </form>
      ) : null}
    </AppShell>
  );
}
