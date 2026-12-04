/**
 * ValorizacionPage.jsx — Pantalla `/inventario/valorizacion`.
 *
 * Vista de solo lectura paginada. Solo `admin` / `gerente`.
 * Los montos se reciben como string y se formatean/totalizan sin `Number()`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosValorizacion } from "../components/FiltrosValorizacion";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { SinPermisoInventario } from "../components/SinPermisoInventario";
import { TablaValorizacion } from "../components/TablaValorizacion";
import { useValorizacion } from "../hooks/useValorizacion";

export function ValorizacionPage() {
  const { puede, ACCIONES } = usePermisos();

  if (!puede(ACCIONES.VER_VALORIZACION)) {
    return (
      <>
        <CabeceraPagina titulo="Inventario · Valorización" />
        <NavegacionInventario />
        <SinPermisoInventario
          mensaje="No tiene permisos para esta operación"
          detalle="La valorización del inventario está reservada a los roles admin y gerente."
        />
      </>
    );
  }

  return <ContenidoValorizacion />;
}

function ContenidoValorizacion() {
  const valorizacion = useValorizacion();

  return (
    <>
      <CabeceraPagina titulo="Inventario · Valorización">
        <Button
          variant="secondary"
          inline
          onClick={valorizacion.recargar}
          loading={valorizacion.cargando}
        >
          Actualizar
        </Button>
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosValorizacion
        filtros={valorizacion.filtros}
        setFiltro={valorizacion.setFiltro}
        limpiarFiltros={valorizacion.limpiarFiltros}
        opcionesLocal={valorizacion.opcionesLocal}
        opcionesMaterial={valorizacion.opcionesMaterial}
      />

      <TablaValorizacion
        filas={valorizacion.filas}
        paginaInfo={valorizacion.paginaInfo}
        setPagina={valorizacion.setPagina}
        moneda={valorizacion.filtros.moneda}
        totalPagina={valorizacion.totalPagina}
        cargando={valorizacion.cargando}
        error={valorizacion.error}
        onReintentar={valorizacion.recargar}
      />
    </>
  );
}
