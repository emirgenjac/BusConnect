import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { homeFor, useAuth, type SessionUser } from "../auth";
import { BrandMark } from "./BrandMark";
import { DemoTraka } from "./DemoTraka";

export function RequireRole({
  roles,
  children,
}: {
  roles: SessionUser["role"][];
  children: ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <DemoTraka />
        <div className="grid min-h-[70vh] place-items-center px-4">
          <div className="text-center">
            <BrandMark />
            <p className="mt-4 text-sm text-navy/70">Provjera sesije…</p>
          </div>
        </div>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/prijava" replace />;
  }
  if (!roles.includes(user.role) && !(user.role === "admin" && roles.includes("dispatcher"))) {
    return <Navigate to={homeFor(user.role)} replace />;
  }
  return children;
}
