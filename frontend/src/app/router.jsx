import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RutaProtegida } from "../features/auth/components/RutaProtegida";
import { AppShell } from "./layout/AppShell";
import { VentasLayout } from "../features/ventas/pages/VentasLayout";
import { PedidosAbiertosPage } from "../features/ventas/pages/PedidosAbiertosPage";
import { VentasListadoPage } from "../features/ventas/pages/VentasListadoPage";
import { NuevoPedidoPage } from "../features/ventas/pages/NuevoPedidoPage";

const LoginPage = lazy(() =>
  import("../features/auth/pages/LoginPage").then((m) => ({
    default: m.LoginPage,
  }))
);
const DashboardPage = lazy(() =>
  import("../features/reportes/pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  }))
);
const InventarioPage = lazy(() =>
  import("../features/inventario/pages/InventarioPage").then((m) => ({
    default: m.InventarioPage,
  }))
);
const LotesPage = lazy(() =>
  import("../features/inventario/pages/LotesPage").then((m) => ({
    default: m.LotesPage,
  }))
);
const NivelesMinimosPage = lazy(() =>
  import("../features/inventario/pages/NivelesMinimosPage").then((m) => ({
    default: m.NivelesMinimosPage,
  }))
);
const AlertasStockPage = lazy(() =>
  import("../features/inventario/pages/AlertasStockPage").then((m) => ({
    default: m.AlertasStockPage,
  }))
);
const MovimientosPage = lazy(() =>
  import("../features/inventario/pages/MovimientosPage").then((m) => ({
    default: m.MovimientosPage,
  }))
);
const StockConsolidadoPage = lazy(() =>
  import("../features/inventario/pages/StockConsolidadoPage").then((m) => ({
    default: m.StockConsolidadoPage,
  }))
);
const ValorizacionPage = lazy(() =>
  import("../features/inventario/pages/ValorizacionPage").then((m) => ({
    default: m.ValorizacionPage,
  }))
);
const TransferenciasPage = lazy(() =>
  import("../features/inventario/pages/TransferenciasPage").then((m) => ({
    default: m.TransferenciasPage,
  }))
);

function CargandoModulo() {
  return (
    <p className="flex items-center justify-center gap-2.5 py-16 text-texto-secundario">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-borde border-t-marca motion-reduce:[animation-duration:2s]"
      />
      Cargando…
    </p>
  );
}

/** Rutas de la SPA. Todo lo que va dentro de <RutaProtegida> exige sesión. */
export function AppRouter() {
  return (
    <Suspense fallback={<CargandoModulo />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<RutaProtegida />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />

            {/* ── Módulo Ventas (feature/ui-ventas) ── */}
            <Route path="/ventas" element={<VentasLayout />}>
              <Route index element={<Navigate to="pedidos-abiertos" replace />} />
              <Route path="pedidos-abiertos" element={<PedidosAbiertosPage />} />
              <Route path="listado" element={<VentasListadoPage />} />
              <Route path="nuevo" element={<NuevoPedidoPage />} />
            </Route>

            {/* ── Módulo Inventario (feature/modulo-productos) ── */}
            <Route path="/inventario" element={<InventarioPage />} />
            <Route path="/inventario/lotes" element={<LotesPage />} />
            <Route
              path="/inventario/niveles-minimos"
              element={<NivelesMinimosPage />}
            />
            <Route path="/inventario/alertas" element={<AlertasStockPage />} />
            <Route
              path="/inventario/movimientos"
              element={<MovimientosPage />}
            />
            <Route
              path="/inventario/consolidado"
              element={<StockConsolidadoPage />}
            />
            <Route
              path="/inventario/valorizacion"
              element={<ValorizacionPage />}
            />
            <Route
              path="/inventario/transferencias"
              element={<TransferenciasPage />}
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}