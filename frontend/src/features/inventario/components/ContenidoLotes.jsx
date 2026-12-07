/**
 * ContenidoLotes.jsx — Cuerpo reutilizable del libro de lotes.
 *
 * Lo montan dos pantallas sobre el mismo hook `useLotes`:
 *   - `/inventario/lotes` (Inventario · Lotes)
 *   - `/produccion/materia-prima` (Producción · Materia prima)
 *
 * Cada pantalla pasa su `titulo` y su componente de subnavegación.
 *
 * Filtros y acciones según RBAC:
 *   - `vendedor`: solo lectura.
 *   - `operario`: crear lote, entrada y consumo.
 *   - `admin` / `gerente`: además desperdicio y cambio de estado.
 *
 * No se envían `PUT`/`PATCH` genérico ni `DELETE` sobre `/inventory/lotes/`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosLotes } from "./FiltrosLotes";
import { ModalConsumoLote } from "./ModalConsumoLote";
import { ModalDesperdicioLote } from "./ModalDesperdicioLote";
import { ModalEntradaLote } from "./ModalEntradaLote";
import { ModalEstadoLote } from "./ModalEstadoLote";
import { ModalLote } from "./ModalLote";
import { TablaLotes } from "./TablaLotes";
import { useLotes } from "../hooks/useLotes";

export function ContenidoLotes({ titulo, navegacion: Navegacion, descripcion }) {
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
      <CabeceraPagina titulo={titulo}>
        {puedeCrear && (
          <Button variant="primary" inline onClick={lotes.abrirCrear}>
            + Nuevo lote
          </Button>
        )}
      </CabeceraPagina>

      {Navegacion && <Navegacion />}

      {descripcion && (
        <p className="mb-5 text-sm text-texto-secundario">{descripcion}</p>
      )}

      <FiltrosLotes
        filtros={lotes.filtros}
        setFiltro={lotes.setFiltro}
        limpiarFiltros={lotes.limpiarFiltros}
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
          localInicial={lotes.localActivo ?? ""}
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
