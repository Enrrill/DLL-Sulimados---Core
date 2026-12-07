/**
 * MovimientosPage.jsx — Pantalla `/auditoria/movimientos`.
 *
 * Auditoría de solo lectura (`admin`, `gerente`, `operario`). El `vendedor`
 * no entra: la subnavegación oculta el enlace y esta pantalla bloquea el
 * acceso directo por URL.
 *
 * El endpoint sigue siendo `GET /inventory/movimientos/`: la auditoría muestra
 * el libro operativo sin duplicar la tabla en el backend.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosMovimientos } from "../components/FiltrosMovimientos";
import { NavegacionAuditoria } from "../components/NavegacionAuditoria";
import { SinPermiso } from "../../../components/SinPermiso";
import { TablaMovimientos } from "../components/TablaMovimientos";
import { useMovimientos } from "../hooks/useMovimientos";

export function MovimientosPage() {
  const { puede, ACCIONES } = usePermisos();

  if (!puede(ACCIONES.VER_MOVIMIENTOS)) {
    return (
      <>
        <CabeceraPagina titulo="Auditoría · Movimientos" />
        <NavegacionAuditoria />
        <SinPermiso
          mensaje="No tiene permisos para esta operación"
          detalle="La auditoría de movimientos está disponible para admin, gerente y operario."
        />
      </>
    );
  }

  return <ContenidoMovimientos />;
}

function ContenidoMovimientos() {
  const movimientos = useMovimientos();

  return (
    <>
      <CabeceraPagina titulo="Auditoría · Movimientos">
        <Button
          variant="secondary"
          inline
          onClick={movimientos.recargar}
          loading={movimientos.cargando}
        >
          Actualizar
        </Button>
      </CabeceraPagina>

      <NavegacionAuditoria />

      <FiltrosMovimientos
        filtros={movimientos.filtros}
        setFiltro={movimientos.setFiltro}
        limpiarFiltros={movimientos.limpiarFiltros}
        opcionesLocal={movimientos.opcionesLocal}
      />

      <TablaMovimientos
        movimientos={movimientos.movimientos}
        paginaInfo={movimientos.paginaInfo}
        setPagina={movimientos.setPagina}
        cargando={movimientos.cargando}
        error={movimientos.error}
        onReintentar={movimientos.recargar}
      />
    </>
  );
}
