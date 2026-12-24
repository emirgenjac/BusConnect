import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth";
import { RequireRole } from "./components/RequireRole";
import { DispecerPocetna } from "./pages/dispecer/Pocetna";
import { Pocetna } from "./pages/javno/Pocetna";
import { Prijava } from "./pages/Prijava";
import { VozacPocetna } from "./pages/vozac/Pocetna";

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
          path="/vozac"
          element={
            <RequireRole roles={["driver"]}>
              <VozacPocetna />
            </RequireRole>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
