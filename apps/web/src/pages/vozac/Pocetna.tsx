import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../../api";
import { useAuth } from "../../auth";
import { AppShell } from "../../components/AppShell";

export function VozacPocetna() {
  const { user } = useAuth();
  const [probe, setProbe] = useState<string | null>(null);

  async function checkCatalog() {
    try {
      await api("/api/buses");
      setProbe("Šifrarnik je neočekivano dostupan.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        setProbe("Šifrarnik je zatvoren za vozača (403).");
        return;
      }
      setProbe(caught instanceof Error ? caught.message : "Provjera nije uspjela");
    }
  }

  return (
    <AppShell eyebrow="Vozač" title={`Zdravo, ${user?.name ?? ""}`}>
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-3xl bg-navy p-6 text-white sm:p-8">
          <p className="text-xs font-semibold tracking-[0.18em] text-sand/70 uppercase">
            Tokom vožnje
          </p>
          <h2 className="mt-3 font-display text-3xl leading-tight">
            Ekran nije potreban dok autobus ide.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/75">
            Potvrdi početak i kraj kad staneš. Lokaciju šalje uređaj ili
            simulator. Lista vlastitih polazaka dolazi u fazi 6.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-full bg-copper px-4 py-2 text-sm font-semibold text-white hover:bg-copper-dark"
          >
            Otvori javnu kartu
          </Link>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6">
          <h2 className="font-display text-2xl">Pristup</h2>
          <p className="mt-2 text-sm leading-6 text-navy/70">
            Vozač vidi samo svoje polaske. Šifrarnik autobusa ostaje kod
            dispečera.
          </p>
          <button
            className="mt-5 rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-sand"
            type="button"
            onClick={() => void checkCatalog()}
          >
            Provjeri pristup šifrarniku
          </button>
          {probe ? (
            <p className="mt-4 rounded-xl bg-sand px-3 py-2 text-sm text-navy">{probe}</p>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
