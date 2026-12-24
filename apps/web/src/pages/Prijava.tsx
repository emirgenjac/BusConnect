import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../api";
import { homeFor, useAuth } from "../auth";
import { BrandMark } from "../components/BrandMark";
import { DemoTraka } from "../components/DemoTraka";

const accounts = [
  {
    label: "Dispečer",
    email: "dispecer@demo.local",
    password: "demo-dispecer",
  },
  {
    label: "Vozač 1",
    email: "vozac1@demo.local",
    password: "demo-vozac",
  },
  {
    label: "Vozač 2",
    email: "vozac2@demo.local",
    password: "demo-vozac",
  },
] as const;

export function Prijava() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("dispecer@demo.local");
  const [password, setPassword] = useState("demo-dispecer");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await login(email, password);
      navigate(homeFor(session.role), { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Prijava nije uspjela",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <DemoTraka />
      <div className="grid min-h-[calc(100vh-2.5rem)] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden bg-navy px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgb(196_98_45_/_0.35),transparent_42%),radial-gradient(circle_at_bottom_left,rgb(255_255_255_/_0.08),transparent_36%)]" />
          <div className="relative">
            <BrandMark light />
          </div>
          <div className="relative max-w-md">
            <p className="text-sm font-semibold tracking-[0.18em] text-sand/70 uppercase">
              Praćenje vožnje
            </p>
            <h1 className="mt-3 font-display text-5xl leading-tight">
              Raspored, vožnja i karta na jednom mjestu.
            </h1>
            <p className="mt-4 text-base leading-7 text-white/75">
              Dispečer vodi vozila i uređaje. Vozač potvrdi početak i kraj.
              Putnik na karti vidi svježu lokaciju.
            </p>
          </div>
          <p className="relative text-sm text-white/55">
            Prototip jednog prevoznika. Putnik nema nalog.
          </p>
        </section>

        <section className="flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md">
            <div className="lg:hidden">
              <BrandMark />
            </div>
            <h2 className="mt-6 font-display text-3xl lg:mt-0">Prijava</h2>
            <p className="mt-2 text-sm leading-6 text-navy/70">
              Dispečer i vozač ulaze istim obrascem.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {accounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  className={`rounded-full border px-3 py-1.5 text-sm ${
                    email === account.email
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-navy hover:bg-sand"
                  }`}
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError(null);
                  }}
                >
                  {account.label}
                </button>
              ))}
            </div>

            <form className="mt-6 space-y-4" onSubmit={onSubmit}>
              <label className="block text-sm font-medium">
                E-pošta
                <input
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label className="block text-sm font-medium">
                Lozinka
                <input
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 outline-none ring-copper/30 focus:ring-4"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {error ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
              ) : null}
              <button
                className="w-full rounded-xl bg-copper px-4 py-2.5 font-semibold text-white hover:bg-copper-dark disabled:opacity-60"
                type="submit"
                disabled={busy}
              >
                {busy ? "Prijava…" : "Prijavi se"}
              </button>
            </form>

            <p className="mt-6 text-sm">
              <Link className="font-medium text-navy underline decoration-copper/50 underline-offset-4" to="/">
                Otvori javnu kartu
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
