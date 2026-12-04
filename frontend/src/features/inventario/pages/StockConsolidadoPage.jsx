/**
 * StockConsolidadoPage.jsx — Pantalla `/inventario/consolidado`.
 *
 * Vista de solo lectura sin paginación. Solo `admin` / `gerente`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosConsolidado } from "../components/FiltrosConsolidado";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { SinPermisoInventario } from "../components/SinPermisoInventario";
import { TablaConsolidado } from "../components/TablaConsolidado";
import { useStockConsolidado } from "../hooks/useStockConsolidado";

export function StockConsolidadoPage() {
  const { puede, ACCIONES } = usePermisos();

  if (!puede(ACCIONES.VER_CONSOLIDADO)) {
    return (
      <>
        <CabeceraPagina titulo="Inventario · Stock consolidado" />
        <NavegacionInventario />
        <SinPermisoInventario
          mensaje="No tiene permisos para esta operación"
          detalle="El stock consolidado está reservado a los roles admin y gerente."
        />
      </>
    );
  }

  return <ContenidoConsolidado />;
}

function ContenidoConsolidado() {
  const consolidado = useStockConsolidado();

  return (
    <>
      <CabeceraPagina titulo="Inventario · Stock consolidado">
        <Button
          variant="secondary"
          inline
          onClick={consolidado.recargar}
          loading={consolidado.cargando}
        >
          Actualizar
        </Button>
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosConsolidado
        filtros={consolidado.filtros}
        setFiltro={consolidado.setFiltro}
        limpiarFiltros={consolidado.limpiarFiltros}
        opcionesLocal={consolidado.opcionesLocal}
        opcionesMaterial={consolidado.opcionesMaterial}
      />

      <TablaConsolidado
        filas={consolidado.filas}
        cargando={consolidado.cargando}
        error={consolidado.error}
        onReintentar={consolidado.recargar}
      />
    </>
  );
}
