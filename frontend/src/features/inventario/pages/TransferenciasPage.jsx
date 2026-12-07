/**
 * TransferenciasPage.jsx — Pantalla `/inventario/transferencias`.
 *
 * Listado paginado de guías con filtros por estado, origen, destino y fechas.
 * Acciones disponibles por RBAC y por estado:
 *   - Crear / editar            → BORRADOR
 *   - Despachar                 → BORRADOR (descuenta stock en origen)
 *   - Recibir                   → EN_TRANSITO
 *   - Rechazar                  → EN_TRANSITO (motivo obligatorio)
 *   - Ver detalle               → cualquier estado
 *
 * El `vendedor` solo puede consultar; `operario`, `admin` y `gerente` operan
 * según la matriz de permisos. El backend sigue siendo la autoridad final.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosGuias } from "../components/FiltrosGuias";
import { ModalDespacharGuia } from "../components/ModalDespacharGuia";
import { ModalDetalleGuia } from "../components/ModalDetalleGuia";
import { ModalGuia } from "../components/ModalGuia";
import { ModalRechazarGuia } from "../components/ModalRechazarGuia";
import { ModalRecibirGuia } from "../components/ModalRecibirGuia";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { SinPermisoInventario } from "../components/SinPermisoInventario";
import { TablaGuias } from "../components/TablaGuias";
import { useGuiasTransferencia } from "../hooks/useGuiasTransferencia";

export function TransferenciasPage() {
  const { puede, ACCIONES } = usePermisos();

  if (!puede(ACCIONES.VER_TRANSFERENCIAS)) {
    return (
      <>
        <CabeceraPagina titulo="Inventario · Transferencias" />
        <NavegacionInventario />
        <SinPermisoInventario
          mensaje="No tiene permisos para esta operación"
          detalle="Las guías de transferencia no están disponibles para su rol."
        />
      </>
    );
  }

  return <ContenidoTransferencias />;
}

function ContenidoTransferencias() {
  const guias = useGuiasTransferencia();
  const { puede, ACCIONES } = usePermisos();

  const puedeCrear = puede(ACCIONES.CREAR_TRANSFERENCIA);
  const puedeEditar = puede(ACCIONES.EDITAR_TRANSFERENCIA);
  const puedeDespachar = puede(ACCIONES.DESPACHAR_TRANSFERENCIA);
  const puedeRecibir = puede(ACCIONES.RECIBIR_TRANSFERENCIA);
  const puedeRechazar = puede(ACCIONES.RECHAZAR_TRANSFERENCIA);

  const accion = guias.accion;
  const catalogoGuia = {
    opcionesLocal: guias.opcionesLocal,
    variantes: guias.variantes,
    unidades: guias.unidades,
    cargarLotesOrigen: guias.cargarLotesOrigen,
  };

  return (
    <>
      <CabeceraPagina titulo="Inventario · Transferencias">
        {puedeCrear && (
          <Button variant="primary" inline onClick={guias.abrirCrear}>
            + Nueva guía
          </Button>
        )}
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosGuias
        filtros={guias.filtros}
        setFiltro={guias.setFiltro}
        limpiarFiltros={guias.limpiarFiltros}
        opcionesLocal={guias.opcionesLocal}
      />

      <TablaGuias
        guias={guias.guias}
        paginaInfo={guias.paginaInfo}
        setPagina={guias.setPagina}
        cargando={guias.cargando}
        error={guias.error}
        onReintentar={guias.recargar}
        puedeEditar={puedeEditar}
        puedeDespachar={puedeDespachar}
        puedeRecibir={puedeRecibir}
        puedeRechazar={puedeRechazar}
        onDetalle={guias.abrirDetalle}
        onEditar={guias.abrirEditar}
        onDespachar={guias.abrirDespachar}
        onRecibir={guias.abrirRecibir}
        onRechazar={guias.abrirRechazar}
      />

      {accion?.tipo === "crear" && (
        <ModalGuia
          key="crear-guia"
          {...catalogoGuia}
          onGuardar={guias.crear}
          onCerrar={guias.cerrarAccion}
        />
      )}

      {accion?.tipo === "detalle" && (
        <ModalDetalleGuia
          guia={accion.guia}
          cargando={accion.cargando}
          error={accion.error}
          onCerrar={guias.cerrarAccion}
        />
      )}

      {(accion?.tipo === "editar" || accion?.tipo === "recibir") &&
        (accion.cargando || accion.error) && (
          <ModalDetalleGuia
            titulo={accion.tipo === "editar" ? "Editar guía" : "Recibir guía"}
            guia={accion.guia}
            cargando={accion.cargando}
            error={accion.error}
            onCerrar={guias.cerrarAccion}
          />
        )}

      {accion?.tipo === "editar" && !accion.cargando && !accion.error && (
        <ModalGuia
          key={`editar-guia-${accion.guia?.id ?? "nueva"}`}
          guia={accion.guia}
          {...catalogoGuia}
          onGuardar={(datos) => guias.actualizar(accion.guia.id, datos)}
          onCerrar={guias.cerrarAccion}
        />
      )}

      {accion?.tipo === "recibir" && !accion.cargando && !accion.error && (
        <ModalRecibirGuia
          key={`recibir-guia-${accion.guia?.id ?? "nueva"}`}
          guia={accion.guia}
          onGuardar={(datos) => guias.recibir(accion.guia.id, datos)}
          onCerrar={guias.cerrarAccion}
        />
      )}

      {accion?.tipo === "despachar" && accion.guia && (
        <ModalDespacharGuia
          guia={accion.guia}
          onConfirmar={() => guias.despachar(accion.guia.id)}
          onCerrar={guias.cerrarAccion}
        />
      )}

      {accion?.tipo === "rechazar" && accion.guia && (
        <ModalRechazarGuia
          guia={accion.guia}
          onGuardar={(datos) => guias.rechazar(accion.guia.id, datos)}
          onCerrar={guias.cerrarAccion}
        />
      )}
    </>
  );
}
