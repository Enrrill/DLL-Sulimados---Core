/**
 * LotesPage.jsx — Pantalla `/inventario/lotes`.
 *
 * Listado paginado (20/pág) con filtros y acciones según RBAC:
 *   - `vendedor`: solo lectura.
 *   - `operario`: crear lote, entrada y consumo.
 *   - `admin` / `gerente`: además desperdicio y cambio de estado.
 *
 * No se envían `PUT`/`PATCH` genérico ni `DELETE` sobre `/inventory/lotes/`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosLotes } from "../components/FiltrosLotes";
import { ModalConsumoLote } from "../components/ModalConsumoLote";
import { ModalDesperdicioLote } from "../components/ModalDesperdicioLote";
import { ModalEntradaLote } from "../components/ModalEntradaLote";
import { ModalEstadoLote } from "../components/ModalEstadoLote";
import { ModalLote } from "../components/ModalLote";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { TablaLotes } from "../components/TablaLotes";
import { useLotes } from "../hooks/useLotes";

export function LotesPage() {
  const lotes = useLotes();
  const { puede, ACCIONES } = usePermisos();

  const puedeCrear = puede(ACCIONES.CREAR_LOTE);
  const puedeEntrada = puede(ACCIONES.REGISTRAR_ENTRADA);
  const puedeConsumo = puede(ACCIONES.REGISTRAR_CONSUMO);
  const puedeDesperdicio = puede(ACCIONES.MARCAR_DESPERDICIO);
  const puedeEstado = puede(ACCIONES.CAMBIAR_ESTADO_LOTE);

  const accion = lotes.accion;

  return (
    <>
      <CabeceraPagina titulo="Inventario · Lotes">
        {puedeCrear && (
          <Button variant="primary" inline onClick={lotes.abrirCrear}>
            + Nuevo lote
          </Button>
        )}
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosLotes
        filtros={lotes.filtros}
        setFiltro={lotes.setFiltro}
        limpiarFiltros={lotes.limpiarFiltros}
        opcionesLocal={lotes.opcionesLocal}
        opcionesMaterial={lotes.opcionesMaterial}
      />

      <TablaLotes
        lotes={lotes.lotes}
        paginaInfo={lotes.paginaInfo}
        setPagina={lotes.setPagina}
        cargando={lotes.cargando}
        error={lotes.error}
        onReintentar={lotes.recargar}
        puedeEntrada={puedeEntrada}
        puedeConsumo={puedeConsumo}
        puedeDesperdicio={puedeDesperdicio}
        puedeEstado={puedeEstado}
        onEntrada={lotes.abrirEntrada}
        onConsumo={lotes.abrirConsumo}
        onDesperdicio={lotes.abrirDesperdicio}
        onEstado={lotes.abrirEstado}
      />

      {accion?.tipo === "crear" && (
        <ModalLote
          opcionesMaterial={lotes.opcionesMaterial}
          opcionesLocal={lotes.opcionesLocal}
          onGuardar={lotes.crear}
          onCerrar={lotes.cerrarAccion}
        />
      )}

      {accion?.tipo === "entrada" && accion.lote && (
        <ModalEntradaLote
          lote={accion.lote}
          onGuardar={(datos) => lotes.registrarEntrada(accion.lote.id, datos)}
          onCerrar={lotes.cerrarAccion}
        />
      )}

      {accion?.tipo === "consumo" && accion.lote && (
        <ModalConsumoLote
          lote={accion.lote}
          onGuardar={(datos) => lotes.registrarConsumo(accion.lote.id, datos)}
          onCerrar={lotes.cerrarAccion}
        />
      )}

      {accion?.tipo === "desperdicio" && accion.lote && (
        <ModalDesperdicioLote
          lote={accion.lote}
          onGuardar={(datos) => lotes.marcarDesperdicio(accion.lote.id, datos)}
          onCerrar={lotes.cerrarAccion}
        />
      )}

      {accion?.tipo === "estado" && accion.lote && (
        <ModalEstadoLote
          lote={accion.lote}
          onGuardar={(estado) => lotes.cambiarEstado(accion.lote.id, estado)}
          onCerrar={lotes.cerrarAccion}
        />
      )}
    </>
  );
}
