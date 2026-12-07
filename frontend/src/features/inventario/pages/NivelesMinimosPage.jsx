/**
 * NivelesMinimosPage.jsx — Pantalla `/inventario/niveles-minimos`.
 *
 * Listado paginado con filtros por local y material. El CRUD se muestra solo
 * a `admin` / `gerente`; `operario` y `vendedor` quedan en modo lectura.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosNivelesMinimos } from "../components/FiltrosNivelesMinimos";
import { ModalConfirmacion } from "../components/ModalConfirmacion";
import { ModalNivelMinimo } from "../components/ModalNivelMinimo";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { TablaNivelesMinimos } from "../components/TablaNivelesMinimos";
import { useNivelesMinimos } from "../hooks/useNivelesMinimos";
import { codigoItem, etiquetaLocalRegistro } from "../utils/presentacion";

export function NivelesMinimosPage() {
  const niveles = useNivelesMinimos();
  const { puede, ACCIONES } = usePermisos();

  const puedeGestionar = puede(ACCIONES.GESTIONAR_NIVELES_MINIMOS);
  const accion = niveles.accion;

  const detalleNivel = accion?.nivel
    ? [codigoItem(accion.nivel), etiquetaLocalRegistro(accion.nivel, "local")]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <>
      <CabeceraPagina titulo="Inventario · Niveles mínimos">
        {puedeGestionar && (
          <Button variant="primary" inline onClick={niveles.abrirCrear}>
            + Nuevo nivel mínimo
          </Button>
        )}
      </CabeceraPagina>

      <NavegacionInventario />

      <FiltrosNivelesMinimos
        filtros={niveles.filtros}
        setFiltro={niveles.setFiltro}
        limpiarFiltros={niveles.limpiarFiltros}
        opcionesLocal={niveles.opcionesLocal}
        opcionesMaterial={niveles.opcionesMaterial}
      />

      <TablaNivelesMinimos
        niveles={niveles.niveles}
        paginaInfo={niveles.paginaInfo}
        setPagina={niveles.setPagina}
        cargando={niveles.cargando}
        error={niveles.error}
        onReintentar={niveles.recargar}
        puedeGestionar={puedeGestionar}
        onEditar={niveles.abrirEditar}
        onEliminar={niveles.abrirEliminar}
      />

      {(accion?.tipo === "crear" || accion?.tipo === "editar") && (
        <ModalNivelMinimo
          key={`${accion.tipo}-${accion.nivel?.id ?? "nuevo"}`}
          nivel={accion.tipo === "editar" ? accion.nivel : null}
          opcionesLocal={niveles.opcionesLocal}
          opcionesMaterial={niveles.opcionesMaterial}
          onGuardar={
            accion.tipo === "crear"
              ? niveles.crear
              : (datos) => niveles.actualizar(accion.nivel.id, datos)
          }
          onCerrar={niveles.cerrarAccion}
        />
      )}

      {accion?.tipo === "eliminar" && accion.nivel && (
        <ModalConfirmacion
          titulo="Eliminar nivel mínimo"
          mensaje="¿Eliminar este nivel mínimo? El material dejará de generar alertas para este local."
          detalle={detalleNivel}
          textoConfirmar="Eliminar nivel"
          onConfirmar={() => niveles.eliminar(accion.nivel.id)}
          onCerrar={niveles.cerrarAccion}
        />
      )}
    </>
  );
}
