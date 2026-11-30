import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RutaProtegida } from "../features/auth/components/RutaProtegida";
import { InicioProvisional } from "./InicioProvisional";
import { PedidosAbiertosPage } from "../features/ventas/pages/PedidosAbiertosPage";
/** Rutas de la SPA. Todo lo que va dentro de <RutaProtegida> exige sesion. */
export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/ventas/pedidos-abiertos" element={<PedidosAbiertosPage />} />

      <Route element={<RutaProtegida />}>
        <Route path="/" element={<InicioProvisional />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
