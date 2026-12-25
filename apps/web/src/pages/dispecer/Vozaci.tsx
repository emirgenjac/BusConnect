import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

type Driver = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string | null;
  active: boolean;
};

type DriverForm = {
  name: string;
  email: string;
  password: string;
  code: string;
  phone: string;
  active: boolean;
};

const emptyForm: DriverForm = {
  name: "",
  email: "",
  password: "",
  code: "",
  phone: "",
  active: true,
};

export function Vozaci() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [form, setForm] = useState<DriverForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setDrivers(await api<Driver[]>("/api/drivers"));
  }

  useEffect(() => {
    load().catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
    });
  }, []);

  function startEdit(driver: Driver) {
    setEditingId(driver.id);
    setForm({
      name: driver.name,
      email: driver.email,
      password: "",
      code: driver.code,
      phone: driver.phone ?? "",
      active: driver.active,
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
      name: form.name,
      email: form.email,
      code: form.code,
      phone: form.phone,
      active: form.active,
      ...(form.password ? { password: form.password } : {}),
    };
    try {
      if (editingId) {
        await api<Driver>(`/api/drivers/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api<Driver>("/api/drivers", {
          method: "POST",
          body: JSON.stringify({ ...payload, password: form.password }),
        });
      }
      resetForm();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Vozač nije snimljen");
    }
  }

  async function onDelete(driver: Driver) {
    if (!window.confirm(`Obrisati vozača ${driver.code}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/drivers/${driver.id}`, { method: "DELETE" });
      if (editingId === driver.id) {
        resetForm();
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Vozač nije obrisan");
    }
  }

  return (
    <AppShell eyebrow="Dispečer" title="Vozači">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="text-sm text-navy/70">
            Novi vozač dobija nalog i može se prijaviti. Telefon nije javan.
            Brisanje prolazi samo ako vozač nema dodjele.
          </p>
          <div className="mt-4 grid gap-3">
            {drivers.map((driver) => (
              <article
                key={driver.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
                      {driver.code}
                    </p>
                    <h2 className="mt-1 font-display text-2xl">{driver.name}</h2>
                    <p className="mt-1 text-sm text-navy/70">{driver.email}</p>
                    {driver.phone ? (
                      <p className="text-sm text-navy/60">{driver.phone}</p>
                    ) : null}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      driver.active
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {driver.active ? "aktivan" : "neaktivan"}
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => startEdit(driver)}
                  >
                    Izmijeni
                  </button>
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => void onDelete(driver)}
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
            {editingId ? "Izmjena vozača" : "Novi vozač"}
          </h2>
          <p className="mt-1 text-sm text-navy/70">
            Šifra i e-pošta moraju biti jedinstvene. Lozinka se ne prikazuje.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Ime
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
            E-pošta
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Lozinka
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="password"
              value={form.password}
              onChange={(event) =>
                setForm((current) => ({ ...current, password: event.target.value }))
              }
              required={!editingId}
              placeholder={editingId ? "Ostavi prazno da ostane ista" : ""}
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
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
            Telefon
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({ ...current, phone: event.target.value }))
              }
            />
          </label>
          <label className="mt-4 flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm((current) => ({ ...current, active: event.target.checked }))
              }
            />
            Aktivan
          </label>
          <div className="mt-5 flex gap-2">
            <button
              className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="submit"
            >
              {editingId ? "Sačuvaj izmjenu" : "Dodaj vozača"}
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
