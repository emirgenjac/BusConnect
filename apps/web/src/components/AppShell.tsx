import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { homeFor, useAuth } from "../auth";
import { BrandMark } from "./BrandMark";
import { DemoTraka } from "./DemoTraka";

export function AppShell({
  children,
  eyebrow,
  title,
}: {
  children: ReactNode;
  eyebrow?: string;
  title?: string;
}) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-paper text-ink">
      <DemoTraka />
      <header className="border-b border-line/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="shrink-0">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand"
            >
              Karta
            </Link>
            {user ? (
              <>
                <Link
                  to={homeFor(user.role)}
                  className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand sm:inline"
                >
                  {user.role === "driver" ? "Moji polasci" : "Autobusi"}
                </Link>
                {user.role !== "driver" ? (
                  <>
                    <Link
                      to="/dispecer/vozaci"
                      className="rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand"
                    >
                      Vozači
                    </Link>
                    <Link
                      to="/dispecer/linije"
                      className="rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand"
                    >
                      Linije
                    </Link>
                    <Link
                      to="/dispecer/stajalista"
                      className="rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand"
                    >
                      Stajališta
                    </Link>
                    <Link
                      to="/dispecer/polasci"
                      className="rounded-full px-3 py-1.5 text-sm font-medium text-navy hover:bg-sand"
                    >
                      Polasci
                    </Link>
                  </>
                ) : null}
                <span className="hidden text-sm text-navy/70 md:inline">{user.name}</span>
                <button
                  className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium hover:bg-sand"
                  type="button"
                  onClick={() => void logout()}
                >
                  Odjava
                </button>
              </>
            ) : (
              <Link
                to="/prijava"
                className="rounded-full bg-navy px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-ink"
              >
                Prijava
              </Link>
            )}
          </nav>
        </div>
      </header>
      {title ? (
        <div className="mx-auto max-w-6xl px-4 pt-8">
          {eyebrow ? (
            <p className="text-xs font-semibold tracking-[0.18em] text-copper uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="mt-1 font-display text-3xl text-ink sm:text-4xl">{title}</h1>
        </div>
      ) : null}
      <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
    </div>
  );
}
