import { Route, Routes } from "react-router-dom";
import { Pocetna } from "./pages/javno/Pocetna";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Pocetna />} />
    </Routes>
  );
}
