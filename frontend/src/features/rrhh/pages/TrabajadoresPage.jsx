import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { FiltrosTrabajadores } from "../components/FiltrosTrabajadores";
import { ModalAsignaciones } from "../components/ModalAsignaciones";
import { ModalTrabajador } from "../components/ModalTrabajador";
import { TablaTrabajadores } from "../components/TablaTrabajadores";
import { useTrabajadores } from "../hooks/useTrabajadores";

export function TrabajadoresPage() {
  const rrhh = useTrabajadores();
  const accion = rrhh.accion;

  return (
    <>
      <CabeceraPagina titulo="Trabajadores">
        <Button variant="secondary" inline onClick={rrhh.recargar} loading={rrhh.cargando}>
          Actualizar
        </Button>
        <Button inline onClick={rrhh.abrirCrear}>
          + Nuevo trabajador
        </Button>
      </CabeceraPagina>

      <p className="mb-5 text-sm text-texto-secundario">
        Personal del negocio y sus locales. Un trabajador puede atender varias sucursales, con un
        solo local principal.
      </p>

      <FiltrosTrabajadores
        filtros={rrhh.filtros}
        setFiltro={rrhh.setFiltro}
        limpiarFiltros={rrhh.limpiarFiltros}
      />

      <TablaTrabajadores
        trabajadores={rrhh.trabajadores}
        paginaInfo={rrhh.paginaInfo}
        setPagina={rrhh.setPagina}
        cargando={rrhh.cargando}
        error={rrhh.error}
        onReintentar={rrhh.recargar}
        onEditar={rrhh.abrirEditar}
        onAsignaciones={rrhh.abrirAsignaciones}
        onDesactivar={rrhh.abrirDesactivar}
        onReactivar={rrhh.reactivar}
      />

      {(accion?.tipo === "crear" || accion?.tipo === "editar") && (
        <ModalTrabajador
          key={`${accion.tipo}-${accion.trabajador?.id ?? "nuevo"}`}
          trabajador={accion.tipo === "editar" ? accion.trabajador : null}
          usuarios={rrhh.usuarios}
          esAdmin={rrhh.esAdmin}
          onGuardar={rrhh.guardarTrabajador}
          onCerrar={rrhh.cerrarAccion}
        />
      )}

      {accion?.tipo === "asignaciones" && (
        <ModalAsignaciones
          trabajador={accion.trabajador}
          locales={rrhh.locales}
          onAgregar={rrhh.agregarAsignacion}
          onReactivar={rrhh.reactivarAsignacion}
          onPrincipal={rrhh.principalAsignacion}
          onQuitar={rrhh.quitarAsignacion}
          onCerrar={rrhh.cerrarAccion}
        />
      )}

      {accion?.tipo === "desactivar" && (
        <ModalConfirmacion
          titulo="Desactivar trabajador"
          mensaje="El trabajador quedará dado de baja lógica. Sus asignaciones y su historial se conservan."
          detalle={accion.trabajador?.nombre_completo}
          textoConfirmar="Desactivar"
          onConfirmar={rrhh.confirmarDesactivar}
          onCerrar={rrhh.cerrarAccion}
        />
      )}
    </>
  );
}
