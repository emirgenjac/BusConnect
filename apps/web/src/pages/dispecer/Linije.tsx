import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";
import { StopMap } from "../../components/StopMap";

type Direction = {
  id: string;
  name: string;
  active: boolean;
};

type Line = {
  id: string;
  code: string;
  name: string;
  active: boolean;
  directions: Direction[];
};

type Stop = {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
};

type OrderedStop = {
  stopId: string;
  sequence: number;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
};

type DirectionStops = {
  directionId: string;
  stops: OrderedStop[];
};

type LineForm = {
  code: string;
  name: string;
  active: boolean;
};

const emptyLineForm: LineForm = {
  code: "",
  name: "",
  active: true,
};

export function Linije() {
  const [lines, setLines] = useState<Line[]>([]);
  const [catalog, setCatalog] = useState<Stop[]>([]);
  const [lineForm, setLineForm] = useState<LineForm>(emptyLineForm);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [directionName, setDirectionName] = useState("");
  const [directionLineId, setDirectionLineId] = useState("");
  const [editingDirectionId, setEditingDirectionId] = useState<string | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<{
    line: Line;
    direction: Direction;
  } | null>(null);
  const [orderedStops, setOrderedStops] = useState<OrderedStop[]>([]);
  const [addStopId, setAddStopId] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [list, stops] = await Promise.all([
      api<Line[]>("/api/lines"),
      api<Stop[]>("/api/stops"),
    ]);
    setLines(list);
    setCatalog(stops);
    if (!directionLineId && list[0]) {
      setDirectionLineId(list[0].id);
    }
  }

  useEffect(() => {
    load().catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
    });
  }, []);

  function startEditLine(line: Line) {
    setEditingLineId(line.id);
    setLineForm({ code: line.code, name: line.name, active: line.active });
    setError(null);
  }

  function resetLineForm() {
    setEditingLineId(null);
    setLineForm(emptyLineForm);
  }

  function startEditDirection(line: Line, direction: Direction) {
    setEditingDirectionId(direction.id);
    setDirectionLineId(line.id);
    setDirectionName(direction.name);
    setError(null);
  }

  function resetDirectionForm() {
    setEditingDirectionId(null);
    setDirectionName("");
  }

  async function openOrder(line: Line, direction: Direction) {
    setError(null);
    try {
      const payload = await api<DirectionStops>(`/api/directions/${direction.id}/stops`);
      setSelectedDirection({ line, direction });
      setOrderedStops(payload.stops);
      const unused = catalog.find(
        (stop) => !payload.stops.some((item) => item.stopId === stop.id),
      );
      setAddStopId(unused?.id ?? "");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Redoslijed nije učitan");
    }
  }

  function moveStop(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= orderedStops.length) {
      return;
    }
    setOrderedStops((current) => {
      const copy = [...current];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      return copy.map((stop, sequenceIndex) => ({
        ...stop,
        sequence: sequenceIndex + 1,
      }));
    });
  }

  function removeOrderedStop(stopId: string) {
    setOrderedStops((current) =>
      current
        .filter((stop) => stop.stopId !== stopId)
        .map((stop, index) => ({ ...stop, sequence: index + 1 })),
    );
  }

  function addOrderedStop() {
    const stop = catalog.find((item) => item.id === addStopId);
    if (!stop) {
      return;
    }
    if (orderedStops.some((item) => item.stopId === stop.id)) {
      setError("Stajalište se na smjeru ne smije ponoviti");
      return;
    }
    setError(null);
    setOrderedStops((current) => [
      ...current,
      {
        stopId: stop.id,
        sequence: current.length + 1,
        code: stop.code,
        name: stop.name,
        latitude: stop.latitude,
        longitude: stop.longitude,
      },
    ]);
    const nextUnused = catalog.find(
      (item) =>
        item.id !== stop.id &&
        !orderedStops.some((ordered) => ordered.stopId === item.id),
    );
    setAddStopId(nextUnused?.id ?? "");
  }

  async function saveOrder() {
    if (!selectedDirection) {
      return;
    }
    setError(null);
    try {
      const payload = await api<DirectionStops>(
        `/api/directions/${selectedDirection.direction.id}/stops`,
        {
          method: "PUT",
          body: JSON.stringify({
            stopIds: orderedStops.map((stop) => stop.stopId),
          }),
        },
      );
      setOrderedStops(payload.stops);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Redoslijed nije snimljen");
    }
  }

  async function onSaveLine(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editingLineId) {
        await api<Line>(`/api/lines/${editingLineId}`, {
          method: "PATCH",
          body: JSON.stringify(lineForm),
        });
      } else {
        await api<Line>("/api/lines", {
          method: "POST",
          body: JSON.stringify(lineForm),
        });
      }
      resetLineForm();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Linija nije snimljena");
    }
  }

  async function onDeleteLine(line: Line) {
    if (!window.confirm(`Obrisati liniju ${line.code}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/lines/${line.id}`, { method: "DELETE" });
      if (editingLineId === line.id) {
        resetLineForm();
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Linija nije obrisana");
    }
  }

  async function onSaveDirection(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editingDirectionId) {
        await api(`/api/directions/${editingDirectionId}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: directionName,
            lineId: directionLineId,
          }),
        });
      } else {
        await api("/api/directions", {
          method: "POST",
          body: JSON.stringify({
            name: directionName,
            lineId: directionLineId,
          }),
        });
      }
      resetDirectionForm();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Smjer nije snimljen");
    }
  }

  async function onDeleteDirection(direction: Direction) {
    if (!window.confirm(`Obrisati smjer ${direction.name}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/directions/${direction.id}`, { method: "DELETE" });
      if (editingDirectionId === direction.id) {
        resetDirectionForm();
      }
      if (selectedDirection?.direction.id === direction.id) {
        setSelectedDirection(null);
        setOrderedStops([]);
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Smjer nije obrisan");
    }
  }

  const unusedStops = catalog.filter(
    (stop) => !orderedStops.some((item) => item.stopId === stop.id),
  );

  return (
    <AppShell eyebrow="Dispečer" title="Linije i smjerovi">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <p className="text-sm text-navy/70">
            Linija A već ima dva smjera. Na svakom smjeru redoslijed stajališta
            ide od 1, a isto stajalište se ne ponavlja. Karta pokazuje tačke
            izabranog smjera.
          </p>
          {lines.map((line) => (
            <article
              key={line.id}
              className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
                    Linija {line.code}
                  </p>
                  <h2 className="mt-1 font-display text-2xl">{line.name}</h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    line.active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {line.active ? "aktivna" : "neaktivna"}
                </span>
              </div>
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {line.directions.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-navy/60">Nema smjerova.</li>
                ) : (
                  line.directions.map((direction) => (
                    <li
                      key={direction.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3 py-2"
                    >
                      <span className="text-sm">
                        {direction.name}
                        {direction.active ? "" : " · neaktivan"}
                      </span>
                      <span className="flex flex-wrap gap-2">
                        <button
                          className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand"
                          type="button"
                          onClick={() => void openOrder(line, direction)}
                        >
                          Redoslijed
                        </button>
                        <button
                          className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand"
                          type="button"
                          onClick={() => startEditDirection(line, direction)}
                        >
                          Izmijeni
                        </button>
                        <button
                          className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand"
                          type="button"
                          onClick={() => void onDeleteDirection(direction)}
                        >
                          Obriši
                        </button>
                      </span>
                    </li>
                  ))
                )}
              </ul>
              <div className="mt-4 flex gap-2">
                <button
                  className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                  type="button"
                  onClick={() => startEditLine(line)}
                >
                  Izmijeni liniju
                </button>
                <button
                  className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                  type="button"
                  onClick={() => void onDeleteLine(line)}
                >
                  Obriši liniju
                </button>
              </div>
            </article>
          ))}
        </div>

        <div className="space-y-6">
          <form
            className="rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
            onSubmit={onSaveLine}
          >
            <h2 className="font-display text-2xl">
              {editingLineId ? "Izmjena linije" : "Nova linija"}
            </h2>
            <label className="mt-5 block text-sm font-medium">
              Šifra
              <input
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={lineForm.code}
                onChange={(event) =>
                  setLineForm((current) => ({ ...current, code: event.target.value }))
                }
                required
              />
            </label>
            <label className="mt-4 block text-sm font-medium">
              Naziv
              <input
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={lineForm.name}
                onChange={(event) =>
                  setLineForm((current) => ({ ...current, name: event.target.value }))
                }
                required
              />
            </label>
            <label className="mt-4 flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={lineForm.active}
                onChange={(event) =>
                  setLineForm((current) => ({ ...current, active: event.target.checked }))
                }
              />
              Aktivna
            </label>
            <div className="mt-5 flex gap-2">
              <button
                className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
                type="submit"
              >
                {editingLineId ? "Sačuvaj liniju" : "Dodaj liniju"}
              </button>
              {editingLineId ? (
                <button
                  className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand"
                  type="button"
                  onClick={resetLineForm}
                >
                  Odustani
                </button>
              ) : null}
            </div>
          </form>

          <form
            className="rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
            onSubmit={onSaveDirection}
          >
            <h2 className="font-display text-2xl">
              {editingDirectionId ? "Izmjena smjera" : "Novi smjer"}
            </h2>
            <label className="mt-5 block text-sm font-medium">
              Linija
              <select
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={directionLineId}
                onChange={(event) => setDirectionLineId(event.target.value)}
                required
              >
                {lines.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.code} · {line.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-sm font-medium">
              Naziv smjera
              <input
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={directionName}
                onChange={(event) => setDirectionName(event.target.value)}
                required
              />
            </label>
            <div className="mt-5 flex gap-2">
              <button
                className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
                type="submit"
              >
                {editingDirectionId ? "Sačuvaj smjer" : "Dodaj smjer"}
              </button>
              {editingDirectionId ? (
                <button
                  className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand"
                  type="button"
                  onClick={resetDirectionForm}
                >
                  Odustani
                </button>
              ) : null}
            </div>
          </form>
        </div>
      </section>

      {selectedDirection ? (
        <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]">
          <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
            Linija {selectedDirection.line.code}
          </p>
          <h2 className="mt-1 font-display text-2xl">
            Redoslijed: {selectedDirection.direction.name}
          </h2>
          <p className="mt-2 text-sm text-navy/70">
            Sequence kreće od 1. Gore i dolje mijenjaju redoslijed, a snimanje
            šalje cijelu listu odjednom.
          </p>
          <div className="mt-4">
            <StopMap
              stops={orderedStops.map((stop) => ({
                id: stop.stopId,
                code: stop.code,
                name: stop.name,
                latitude: stop.latitude,
                longitude: stop.longitude,
                sequence: stop.sequence,
              }))}
              emptyText="Nema stajališta na smjeru."
            />
          </div>
          <ol className="mt-4 divide-y divide-line rounded-xl border border-line">
            {orderedStops.length === 0 ? (
              <li className="px-3 py-2 text-sm text-navy/60">Nema stajališta na smjeru.</li>
            ) : (
              orderedStops.map((stop, index) => (
                <li
                  key={stop.stopId}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="text-sm">
                    {stop.sequence}. {stop.code} · {stop.name}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <button
                      className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand disabled:opacity-40"
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveStop(index, -1)}
                    >
                      Gore
                    </button>
                    <button
                      className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand disabled:opacity-40"
                      type="button"
                      disabled={index === orderedStops.length - 1}
                      onClick={() => moveStop(index, 1)}
                    >
                      Dolje
                    </button>
                    <button
                      className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sand"
                      type="button"
                      onClick={() => removeOrderedStop(stop.stopId)}
                    >
                      Ukloni
                    </button>
                  </span>
                </li>
              ))
            )}
          </ol>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="min-w-56 flex-1 text-sm font-medium">
              Dodaj stajalište
              <select
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                value={addStopId}
                onChange={(event) => setAddStopId(event.target.value)}
              >
                {unusedStops.length === 0 ? (
                  <option value="">Nema slobodnih stajališta</option>
                ) : (
                  unusedStops.map((stop) => (
                    <option key={stop.id} value={stop.id}>
                      {stop.code} · {stop.name}
                    </option>
                  ))
                )}
              </select>
            </label>
            <button
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand disabled:opacity-40"
              type="button"
              disabled={!addStopId || unusedStops.length === 0}
              onClick={addOrderedStop}
            >
              Dodaj na smjer
            </button>
            <button
              className="rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="button"
              onClick={() => void saveOrder()}
            >
              Sačuvaj redoslijed
            </button>
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
