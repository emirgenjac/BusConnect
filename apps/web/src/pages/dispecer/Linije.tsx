import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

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
  const [lineForm, setLineForm] = useState<LineForm>(emptyLineForm);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [directionName, setDirectionName] = useState("");
  const [directionLineId, setDirectionLineId] = useState("");
  const [editingDirectionId, setEditingDirectionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const list = await api<Line[]>("/api/lines");
    setLines(list);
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
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Smjer nije obrisan");
    }
  }

  return (
    <AppShell eyebrow="Dispečer" title="Linije i smjerovi">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <p className="text-sm text-navy/70">
            Linija A već ima dva smjera. Nova linija može dobiti smjerove odmah
            nakon unosa. Redoslijed stajališta dolazi kasnije.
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
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <span className="text-sm">
                        {direction.name}
                        {direction.active ? "" : " · neaktivan"}
                      </span>
                      <span className="flex gap-2">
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
    </AppShell>
  );
}
