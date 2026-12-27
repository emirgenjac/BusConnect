import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";
import { StopMap } from "../../components/StopMap";

type Stop = {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
};

type StopForm = {
  code: string;
  name: string;
  latitude: string;
  longitude: string;
};

const emptyForm: StopForm = {
  code: "",
  name: "",
  latitude: "44.2034",
  longitude: "17.9078",
};

export function Stajalista() {
  const [stops, setStops] = useState<Stop[]>([]);
  const [form, setForm] = useState<StopForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setStops(await api<Stop[]>("/api/stops"));
  }

  useEffect(() => {
    load().catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
    });
  }, []);

  function startEdit(stop: Stop) {
    setEditingId(stop.id);
    setForm({
      code: stop.code,
      name: stop.name,
      latitude: String(stop.latitude),
      longitude: String(stop.longitude),
    });
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      code: form.code,
      name: form.name,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
    };
    try {
      if (editingId) {
        await api<Stop>(`/api/stops/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api<Stop>("/api/stops", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      resetForm();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Stajalište nije snimljeno");
    }
  }

  async function onDelete(stop: Stop) {
    if (!window.confirm(`Obrisati stajalište ${stop.code}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/stops/${stop.id}`, { method: "DELETE" });
      if (editingId === stop.id) {
        resetForm();
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Stajalište nije obrisano");
    }
  }

  return (
    <AppShell eyebrow="Dispečer" title="Stajališta">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <section className="mb-6">
        <StopMap
          stops={stops}
          emptyText="Nema stajališta. Dodaj prvo da se pojavi marker."
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="text-sm text-navy/70">
            Svaki marker nosi naziv stajališta. Brisanje prolazi samo ako
            stajalište nije na smjeru.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {stops.map((stop) => (
              <article
                key={stop.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
              >
                <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
                  {stop.code}
                </p>
                <h2 className="mt-1 font-display text-2xl">{stop.name}</h2>
                <p className="mt-3 text-sm text-navy/70">
                  {stop.latitude.toFixed(6)}, {stop.longitude.toFixed(6)}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => startEdit(stop)}
                  >
                    Izmijeni
                  </button>
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => void onDelete(stop)}
                  >
                    Obriši
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <form
          className="h-fit rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
          onSubmit={onSave}
        >
          <h2 className="font-display text-2xl">
            {editingId ? "Izmjena stajališta" : "Novo stajalište"}
          </h2>
          <p className="mt-1 text-sm text-navy/70">
            Šifra mora biti jedinstvena. Širina je −90..90, dužina −180..180.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Šifra
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={form.code}
              onChange={(event) =>
                setForm((current) => ({ ...current, code: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Naziv
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Širina
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="number"
              step="0.000001"
              min={-90}
              max={90}
              value={form.latitude}
              onChange={(event) =>
                setForm((current) => ({ ...current, latitude: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Dužina
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="number"
              step="0.000001"
              min={-180}
              max={180}
              value={form.longitude}
              onChange={(event) =>
                setForm((current) => ({ ...current, longitude: event.target.value }))
              }
              required
            />
          </label>
          <div className="mt-5 flex gap-2">
            <button
              className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="submit"
            >
              {editingId ? "Sačuvaj izmjenu" : "Dodaj stajalište"}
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
    </AppShell>
  );
}
