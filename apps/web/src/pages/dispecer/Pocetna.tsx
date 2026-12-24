import { FormEvent, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { AppShell } from "../../components/AppShell";

type Bus = {
  id: string;
  code: string;
  plate: string;
  capacity: number;
  active: boolean;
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

export function DispecerPocetna() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState("");
  const [busId, setBusId] = useState("");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function onCreate(event: FormEvent) {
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

      <section className="mt-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl">Autobusi</h2>
            <p className="mt-1 text-sm text-navy/70">
              Šifrarnik je dostupan dispečeru. Vozač na ovoj ruti dobija 403.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
            </article>
          ))}
        </div>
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
          onSubmit={onCreate}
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
