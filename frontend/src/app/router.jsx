import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RutaProtegida } from "../features/auth/components/RutaProtegida";
import { RutaPorRol } from "../features/auth/components/RutaPorRol";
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
const StockPage = lazy(() =>
  import("../features/inventario/pages/StockPage").then((m) => ({
    default: m.StockPage,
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
const CatalogoPage = lazy(() =>
  import("../features/catalogo/pages/CatalogoPage").then((m) => ({
    default: m.CatalogoPage,
  }))
);
const MovimientosPage = lazy(() =>
  import("../features/auditoria/pages/MovimientosPage").then((m) => ({
    default: m.MovimientosPage,
  }))
);
const MateriaPrimaPage = lazy(() =>
  import("../features/produccion/pages/MateriaPrimaPage").then((m) => ({
    default: m.MateriaPrimaPage,
  }))
);
const PerfilPage = lazy(() =>
  import("../features/perfil/pages/PerfilPage").then((m) => ({
    default: m.PerfilPage,
  }))
);
const UsuariosPage = lazy(() =>
  import("../features/usuarios/pages/UsuariosPage").then((m) => ({
    default: m.UsuariosPage,
  }))
);
const LocalesPage = lazy(() =>
  import("../features/locales/pages/LocalesPage").then((m) => ({
    default: m.LocalesPage,
  }))
);
const TrabajadoresPage = lazy(() =>
  import("../features/rrhh/pages/TrabajadoresPage").then((m) => ({
    default: m.TrabajadoresPage,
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
            <Route path="/perfil" element={<PerfilPage />} />

            {/* ── Módulo Ventas (feature/ui-ventas) ── */}
            <Route path="/ventas" element={<VentasLayout />}>
              <Route index element={<Navigate to="pedidos-abiertos" replace />} />
              <Route path="pedidos-abiertos" element={<PedidosAbiertosPage />} />
              <Route path="listado" element={<VentasListadoPage />} />
              <Route path="nuevo" element={<NuevoPedidoPage />} />
            </Route>

            {/* ── Administración del sistema ── */}
            <Route
              path="/usuarios"
              element={
                <RutaPorRol roles={["admin"]}>
                  <UsuariosPage />
                </RutaPorRol>
              }
            />
            <Route
              path="/locales"
              element={
                <RutaPorRol roles={["admin"]}>
                  <LocalesPage />
                </RutaPorRol>
              }
            />

            {/* ── RRHH: trabajadores y asignaciones multi-local ── */}
            <Route
              path="/rrhh/trabajadores"
              element={
                <RutaPorRol roles={["admin", "gerente"]}>
                  <TrabajadoresPage />
                </RutaPorRol>
              }
            />
            <Route path="/rrhh" element={<Navigate to="/rrhh/trabajadores" replace />} />

            {/* ── Catálogo maestro (definiciones) ── */}
            <Route path="/catalogo" element={<CatalogoPage />} />

            {/* ── Inventario: stock por local y control ── */}
            <Route path="/inventario" element={<StockPage />} />
            <Route path="/inventario/lotes" element={<LotesPage />} />
            <Route
              path="/inventario/niveles-minimos"
              element={<NivelesMinimosPage />}
            />
            <Route path="/inventario/alertas" element={<AlertasStockPage />} />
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

            {/* ── Producción: materia prima (Fase 1) ── */}
            <Route
              path="/produccion/materia-prima"
              element={<MateriaPrimaPage />}
            />

            {/* ── Auditoría: movimientos de stock ── */}
            <Route
              path="/auditoria/movimientos"
              element={<MovimientosPage />}
            />
            <Route
              path="/auditoria"
              element={<Navigate to="/auditoria/movimientos" replace />}
            />

            {/* Compatibilidad: la pantalla se movió a Auditoría. */}
            <Route
              path="/inventario/movimientos"
              element={<Navigate to="/auditoria/movimientos" replace />}
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}