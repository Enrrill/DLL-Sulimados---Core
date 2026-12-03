import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RutaProtegida } from "../features/auth/components/RutaProtegida";
import { InicioProvisional } from "./InicioProvisional";
import { AppShell } from "./layout/AppShell";
import { VentasLayout } from "../features/ventas/pages/VentasLayout";
import { PedidosAbiertosPage } from "../features/ventas/pages/PedidosAbiertosPage";
import { VentasListadoPage } from "../features/ventas/pages/VentasListadoPage";
import { NuevoPedidoPage } from "../features/ventas/pages/NuevoPedidoPage";

/** Rutas de la SPA. Todo lo que va dentro de <RutaProtegida> exige sesion. */
export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AppShell />}>
        <Route path="/ventas" element={<VentasLayout />}>
          <Route index element={<Navigate to="pedidos-abiertos" replace />} />
          <Route path="pedidos-abiertos" element={<PedidosAbiertosPage />} />
          <Route path="listado" element={<VentasListadoPage />} />
          <Route path="nuevo" element={<NuevoPedidoPage />} />
          <Route path="editar/:id" element={<NuevoPedidoPage />} />
        </Route>
      </Route>

      <Route element={<RutaProtegida />}>
        <Route path="/" element={<InicioProvisional />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}