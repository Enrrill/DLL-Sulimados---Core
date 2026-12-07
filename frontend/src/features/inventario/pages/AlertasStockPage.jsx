/**
 * AlertasStockPage.jsx — Pantalla `/inventario/alertas`.
 *
 * Lista sin paginación (`GET /inventory/alertas-stock/`) con filtros por
 * local y severidad. Cada alerta enlaza a la pantalla de lotes.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosAlertas } from "../components/FiltrosAlertas";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { TablaAlertas } from "../components/TablaAlertas";
import { useAlertasStock } from "../hooks/useAlertasStock";

export function AlertasStockPage() {
  const alertas = useAlertasStock();

  return (
    <>
      <CabeceraPagina titulo="Inventario · Alertas de stock">
        <Button
          variant="secondary"
          inline
          onClick={alertas.recargar}
          loading={alertas.cargando}
        >
          Actualizar
        </Button>
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosAlertas
        filtros={alertas.filtros}
        setFiltro={alertas.setFiltro}
        limpiarFiltros={alertas.limpiarFiltros}
        opcionesLocal={alertas.opcionesLocal}
      />

      <TablaAlertas
        alertas={alertas.alertas}
        cargando={alertas.cargando}
        error={alertas.error}
        onReintentar={alertas.recargar}
      />
    </>
  );
}
