import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

type Bus = {
  id: string;
  code: string;
  plate: string;
  capacity: number;
  active: boolean;
  notes: string | null;
};

type Device = {
  id: string;
  name: string;
  busId: string | null;
  busCode: string | null;
  active: boolean;
  lastSeenAt: string | null;
};

type CreatedDevice = Device & { token: string };

type BusForm = {
  code: string;
  plate: string;
  capacity: string;
  notes: string;
  active: boolean;
};

const emptyBusForm: BusForm = {
  code: "",
  plate: "",
  capacity: "40",
  notes: "",
  active: true,
};

export function DispecerPocetna() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState("");
  const [busId, setBusId] = useState("");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busForm, setBusForm] = useState<BusForm>(emptyBusForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  async function load() {
    const [busList, deviceList] = await Promise.all([
      api<Bus[]>("/api/buses"),
      api<Device[]>("/api/devices"),
    ]);
    setBuses(busList);
    setDevices(deviceList);
  }

  useEffect(() => {
    load().catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Učitavanje nije uspjelo");
    });
  }, []);

  async function onCreateDevice(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setCreatedToken(null);
    setCopied(false);
    try {
      const created = await api<CreatedDevice>("/api/devices", {
        method: "POST",
        body: JSON.stringify({ name, busId: busId || null }),
      });
      setCreatedToken(created.token);
      setName("");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Uređaj nije snimljen");
    }
  }

  async function copyToken() {
    if (!createdToken) {
      return;
    }
    await navigator.clipboard.writeText(createdToken);
    setCopied(true);
  }

  function startEdit(bus: Bus) {
    setEditingId(bus.id);
    setBusForm({
      code: bus.code,
      plate: bus.plate,
      capacity: String(bus.capacity),
      notes: bus.notes ?? "",
      active: bus.active,
    });
    setError(null);
  }

  function resetBusForm() {
    setEditingId(null);
    setBusForm(emptyBusForm);
  }

  async function onSaveBus(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      code: busForm.code,
      plate: busForm.plate,
      capacity: Number(busForm.capacity),
      notes: busForm.notes,
      active: busForm.active,
    };
    try {
      if (editingId) {
        await api<Bus>(`/api/buses/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api<Bus>("/api/buses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      resetBusForm();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Autobus nije snimljen");
    }
  }

  async function onDeleteBus(bus: Bus) {
    if (!window.confirm(`Obrisati autobus ${bus.code}?`)) {
      return;
    }
    setError(null);
    try {
      await api(`/api/buses/${bus.id}`, { method: "DELETE" });
      if (editingId === bus.id) {
        resetBusForm();
      }
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Autobus nije obrisan");
    }
  }

  const boundDevices = devices.filter((device) => device.busId).length;

  return (
    <AppShell eyebrow="Dispečer" title="Pregled voznog parka">
      {error ? (
        <p className="mb-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Autobusi" value={String(buses.length)} hint="u šifrarniku" />
        <Stat label="Uređaji" value={String(devices.length)} hint={`${boundDevices} vezanih`} />
        <Stat
          label="Slobodni uređaji"
          value={String(devices.length - boundDevices)}
          hint="bez autobusa"
        />
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <h2 className="font-display text-2xl">Autobusi</h2>
          <p className="mt-1 text-sm text-navy/70">
            Novi autobus se odmah vidi u listi. Brisanje prolazi samo ako nema
            uređaja, dodjela ni mjerenja.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {buses.map((bus) => (
              <article
                key={bus.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.16em] text-copper uppercase">
                      {bus.code}
                    </p>
                    <h3 className="mt-1 font-display text-2xl">{bus.plate}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      bus.active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {bus.active ? "aktivan" : "neaktivan"}
                  </span>
                </div>
                <p className="mt-4 text-sm text-navy/70">{bus.capacity} mjesta</p>
                {bus.notes ? (
                  <p className="mt-1 text-sm text-navy/60">{bus.notes}</p>
                ) : null}
                <div className="mt-4 flex gap-2">
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => startEdit(bus)}
                  >
                    Izmijeni
                  </button>
                  <button
                    className="rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sand"
                    type="button"
                    onClick={() => void onDeleteBus(bus)}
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
          onSubmit={onSaveBus}
        >
          <h2 className="font-display text-2xl">
            {editingId ? "Izmjena autobusa" : "Novi autobus"}
          </h2>
          <p className="mt-1 text-sm text-navy/70">
            Šifra i tablica moraju biti jedinstvene.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Šifra
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={busForm.code}
              onChange={(event) =>
                setBusForm((current) => ({ ...current, code: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Tablica
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={busForm.plate}
              onChange={(event) =>
                setBusForm((current) => ({ ...current, plate: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Kapacitet
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              type="number"
              min={1}
              step={1}
              value={busForm.capacity}
              onChange={(event) =>
                setBusForm((current) => ({ ...current, capacity: event.target.value }))
              }
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Napomena
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={busForm.notes}
              onChange={(event) =>
                setBusForm((current) => ({ ...current, notes: event.target.value }))
              }
            />
          </label>
          <label className="mt-4 flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={busForm.active}
              onChange={(event) =>
                setBusForm((current) => ({ ...current, active: event.target.checked }))
              }
            />
            Aktivan
          </label>
          <div className="mt-5 flex gap-2">
            <button
              className="flex-1 rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
              type="submit"
            >
              {editingId ? "Sačuvaj izmjenu" : "Dodaj autobus"}
            </button>
            {editingId ? (
              <button
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-sand"
                type="button"
                onClick={resetBusForm}
              >
                Odustani
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <h2 className="font-display text-2xl">Uređaji</h2>
          <p className="mt-1 text-sm text-navy/70">
            Token se prikaže jednom, pri kreiranju. U bazi ostaje samo hash.
          </p>
          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
            {devices.length === 0 ? (
              <p className="px-4 py-6 text-sm text-navy/70">Nema uređaja.</p>
            ) : (
              <ul className="divide-y divide-line">
                {devices.map((device) => (
                  <li key={device.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-semibold">{device.name}</p>
                      <p className="text-sm text-navy/65">
                        {device.busCode ?? "nije vezan"}
                        {device.lastSeenAt
                          ? ` · ${new Date(device.lastSeenAt).toLocaleString("bs-BA")}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        device.busId ? "bg-sand text-navy" : "bg-[#f6e4d4] text-[#6d3a1c]"
                      }`}
                    >
                      {device.busId ? "vezan" : "slobodan"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <form
          className="h-fit rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgb(16_36_44_/_0.05)]"
          onSubmit={onCreateDevice}
        >
          <h2 className="font-display text-2xl">Novi uređaj</h2>
          <p className="mt-1 text-sm text-navy/70">
            Nakon snimanja token se vidi samo na ovom ekranu.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Naziv
            <input
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Autobus
            <select
              className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
              value={busId}
              onChange={(event) => setBusId(event.target.value)}
            >
              <option value="">Nije vezan</option>
              {buses.map((bus) => (
                <option key={bus.id} value={bus.id}>
                  {bus.code}
                </option>
              ))}
            </select>
          </label>
          <button
            className="mt-5 w-full rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark"
            type="submit"
          >
            Kreiraj uređaj
          </button>
          {createdToken ? (
            <div className="mt-4 rounded-xl border border-copper/30 bg-[#f6e4d4] p-3">
              <p className="text-sm font-semibold text-[#6d3a1c]">
                Token uređaja, sačuvaj ga sada
              </p>
              <code className="mt-2 block break-all text-sm text-ink">{createdToken}</code>
              <button
                className="mt-3 rounded-full border border-copper/40 bg-white px-3 py-1 text-sm font-medium"
                type="button"
                onClick={() => void copyToken()}
              >
                {copied ? "Kopirano" : "Kopiraj token"}
              </button>
            </div>
          ) : null}
        </form>
      </section>
    </AppShell>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <article className="rounded-2xl bg-navy px-4 py-4 text-white">
      <p className="text-xs font-semibold tracking-[0.16em] text-sand/70 uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl">{value}</p>
      <p className="mt-1 text-sm text-white/65">{hint}</p>
    </article>
  );
}
