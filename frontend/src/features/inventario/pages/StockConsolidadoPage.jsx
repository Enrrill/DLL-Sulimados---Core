/**
 * StockConsolidadoPage.jsx — Pantalla `/inventario/consolidado`.
 *
 * Vista de solo lectura sin paginación. Solo `admin` / `gerente`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { useAuth } from "../../../hooks/useAuth";
import { usePermisos } from "../../../hooks/usePermisos";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { SinPermiso } from "../../../components/SinPermiso";
import { TablaConsolidado } from "../components/TablaConsolidado";
import { useStockConsolidado } from "../hooks/useStockConsolidado";

export function StockConsolidadoPage() {
  const usuario = useAuth((s) => s.usuario);
  const { puede, ACCIONES, esAdmin } = usePermisos();
  const esGlobal = Boolean(usuario?.es_global) || esAdmin;

  if (!puede(ACCIONES.VER_CONSOLIDADO) || !esGlobal) {
    return (
      <>
        <CabeceraPagina titulo="Inventario · Stock consolidado" />
        <NavegacionInventario />
        <SinPermiso
          mensaje="No tiene permisos para esta operación"
          detalle="El stock consolidado está reservado a usuarios con alcance global."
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

      <TablaConsolidado
        filas={consolidado.filas}
        cargando={consolidado.cargando}
        error={consolidado.error}
        onReintentar={consolidado.recargar}
      />
    </>
  );
}
