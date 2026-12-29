import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth";
import { RequireRole } from "./components/RequireRole";
import { DispecerPocetna } from "./pages/dispecer/Pocetna";
import { Linije } from "./pages/dispecer/Linije";
import { Polasci } from "./pages/dispecer/Polasci";
import { Stajalista } from "./pages/dispecer/Stajalista";
import { Vozaci } from "./pages/dispecer/Vozaci";
import { Pocetna } from "./pages/javno/Pocetna";
import { Prijava } from "./pages/Prijava";
import { VozacPocetna } from "./pages/vozac/Pocetna";
import { VozacPolazak } from "./pages/vozac/Polazak";

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Pocetna />} />
        <Route path="/prijava" element={<Prijava />} />
        <Route
          path="/dispecer"
          element={
            <RequireRole roles={["admin", "dispatcher"]}>
              <DispecerPocetna />
            </RequireRole>
          }
        />
        <Route
          path="/dispecer/vozaci"
          element={
            <RequireRole roles={["admin", "dispatcher"]}>
              <Vozaci />
            </RequireRole>
          }
        />
        <Route
          path="/dispecer/linije"
          element={
            <RequireRole roles={["admin", "dispatcher"]}>
              <Linije />
            </RequireRole>
          }
        />
        <Route
          path="/dispecer/stajalista"
          element={
            <RequireRole roles={["admin", "dispatcher"]}>
              <Stajalista />
            </RequireRole>
          }
        />
        <Route
          path="/dispecer/polasci"
          element={
            <RequireRole roles={["admin", "dispatcher"]}>
              <Polasci />
            </RequireRole>
          }
        />
        <Route
          path="/vozac"
          element={
            <RequireRole roles={["driver"]}>
              <VozacPocetna />
            </RequireRole>
          }
        />
        <Route
          path="/vozac/polasci/:id"
          element={
            <RequireRole roles={["driver"]}>
              <VozacPolazak />
            </RequireRole>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
