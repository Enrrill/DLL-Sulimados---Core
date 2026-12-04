import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RutaProtegida } from "../features/auth/components/RutaProtegida";
import { AppShell } from "./layout/AppShell";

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
            {/* ── Módulo Inventario (feature/modulo-productos) ── */}
            <Route path="/inventario" element={<InventarioPage />} />
            <Route path="/inventario/lotes" element={<LotesPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
