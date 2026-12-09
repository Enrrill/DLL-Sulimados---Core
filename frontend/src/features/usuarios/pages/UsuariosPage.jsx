import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { FiltrosUsuarios } from "../components/FiltrosUsuarios";
import { ModalRestablecerPassword } from "../components/ModalRestablecerPassword";
import { ModalUsuario } from "../components/ModalUsuario";
import { TablaUsuarios } from "../components/TablaUsuarios";
import { useUsuarios } from "../hooks/useUsuarios";

export function UsuariosPage() {
  const usuarios = useUsuarios();
  const accion = usuarios.accion;

  return (
    <>
      <CabeceraPagina titulo="Usuarios">
        <Button variant="secondary" inline onClick={usuarios.recargar} loading={usuarios.cargando}>
          Actualizar
        </Button>
        <Button inline onClick={usuarios.abrirCrear}>
          + Nuevo usuario
        </Button>
      </CabeceraPagina>

      <p className="mb-5 text-sm text-texto-secundario">
        Administra el acceso al sistema, los roles y el alcance por local. El rol admin siempre
        tiene alcance global.
      </p>

      <FiltrosUsuarios
        filtros={usuarios.filtros}
        setFiltro={usuarios.setFiltro}
        limpiarFiltros={usuarios.limpiarFiltros}
      />

      <TablaUsuarios
        usuarios={usuarios.usuarios}
        paginaInfo={usuarios.paginaInfo}
        setPagina={usuarios.setPagina}
        cargando={usuarios.cargando}
        error={usuarios.error}
        onReintentar={usuarios.recargar}
        usuarioActualId={usuarios.usuarioActual?.id}
        onEditar={usuarios.abrirEditar}
        onDesactivar={usuarios.abrirDesactivar}
        onReactivar={usuarios.reactivar}
        onRestablecer={usuarios.abrirReset}
      />

      {(accion?.tipo === "crear" || accion?.tipo === "editar") && (
        <ModalUsuario
          key={`${accion.tipo}-${accion.usuario?.id ?? "nuevo"}`}
          usuario={accion.tipo === "editar" ? accion.usuario : null}
          locales={usuarios.locales}
          onGuardar={usuarios.guardar}
          onCerrar={usuarios.cerrarAccion}
        />
      )}

      {accion?.tipo === "desactivar" && (
        <ModalConfirmacion
          titulo="Desactivar usuario"
          mensaje="El usuario perderá acceso al sistema y se revocarán sus sesiones abiertas."
          detalle={accion.usuario?.nombre_usuario}
          textoConfirmar="Desactivar"
          onConfirmar={usuarios.confirmarDesactivar}
          onCerrar={usuarios.cerrarAccion}
        />
      )}

      {accion?.tipo === "reset" && (
        <ModalRestablecerPassword
          usuario={accion.usuario}
          onGuardar={usuarios.confirmarReset}
          onCerrar={usuarios.cerrarAccion}
        />
      )}
    </>
  );
}
