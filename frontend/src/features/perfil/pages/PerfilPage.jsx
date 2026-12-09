import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { useAviso } from "../../../hooks/useAviso";
import { useAuth } from "../../../hooks/useAuth";
import { cerrarSesion } from "../../../services/auth";
import { erroresPorCampo, manejarErrorHttp } from "../../../services/errores";
import { ModalCambiarPassword } from "../components/ModalCambiarPassword";
import { actualizarPerfil, cambiarPassword } from "../api/perfilService";

function etiquetaLocal(usuario) {
  const local = usuario?.local_info;
  if (local) return [local.codigo, local.nombre].filter(Boolean).join(" - ");
  return usuario?.local ? `Local ${usuario.local}` : "Sin local asignado";
}

export function PerfilPage() {
  const usuario = useAuth((s) => s.usuario);
  const setUsuario = useAuth((s) => s.setUsuario);
  const mostrarAviso = useAviso((s) => s.mostrar);
  const navigate = useNavigate();

  const [datos, setDatos] = useState({
    nombre: usuario?.nombre ?? "",
    apellido: usuario?.apellido ?? "",
    correo: usuario?.correo ?? "",
  });
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [modalPassword, setModalPassword] = useState(false);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- sincroniza el formulario con el perfil cargado
    setDatos({
      nombre: usuario?.nombre ?? "",
      apellido: usuario?.apellido ?? "",
      correo: usuario?.correo ?? "",
    });
  }, [usuario]);

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function guardar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!datos.correo.trim()) nuevos.correo = "Este campo es obligatorio.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setGuardando(true);
    setErrorServidor("");

    try {
      const actualizado = await actualizarPerfil({
        nombre: datos.nombre.trim(),
        apellido: datos.apellido.trim(),
        correo: datos.correo.trim(),
      });
      setUsuario(actualizado);
      mostrarAviso("Perfil actualizado.", { tono: "exito" });
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setErrorServidor(normalizado.detalle || normalizado.message);
      setErrores(erroresPorCampo(normalizado.datos));
    } finally {
      setGuardando(false);
    }
  }

  async function guardarPassword(datosPassword) {
    try {
      await cambiarPassword(datosPassword);
      setModalPassword(false);
      cerrarSesion();
      navigate("/login", {
        replace: true,
        state: { aviso: "Contraseña actualizada. Inicia sesión de nuevo." },
      });
      return { ok: true };
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      return {
        ok: false,
        mensaje: normalizado.detalle || normalizado.message,
        errores: erroresPorCampo(normalizado.datos),
      };
    }
  }

  const local = etiquetaLocal(usuario);
  const alcance = usuario?.rol === "admin" || usuario?.es_global ? "Global" : "Local";

  return (
    <>
      <CabeceraPagina titulo="Mi perfil">
        <Button variant="secondary" inline onClick={() => setModalPassword(true)}>
          Cambiar contraseña
        </Button>
      </CabeceraPagina>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
          <header className="border-b border-borde px-6 py-4">
            <h2 className="text-base font-semibold text-texto">Datos personales</h2>
            <p className="mt-0.5 text-xs text-texto-secundario">
              Puedes actualizar tu nombre, apellido y correo de contacto.
            </p>
          </header>

          <form onSubmit={guardar} noValidate className="flex flex-col gap-4 px-6 py-5">
            {errorServidor && (
              <p
                role="alert"
                className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
              >
                {errorServidor}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Nombre"
                value={datos.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
                error={errores.nombre}
                autoComplete="given-name"
              />
              <TextField
                label="Apellido"
                value={datos.apellido}
                onChange={(e) => cambiar("apellido", e.target.value)}
                error={errores.apellido}
                autoComplete="family-name"
              />
              <TextField
                label="Correo *"
                type="email"
                value={datos.correo}
                onChange={(e) => cambiar("correo", e.target.value)}
                error={errores.correo}
                autoComplete="email"
              />
              <TextField
                label="Usuario"
                value={usuario?.nombre_usuario ?? ""}
                readOnly
                disabled
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" inline loading={guardando} loadingText="Guardando…">
                Guardar cambios
              </Button>
            </div>
          </form>
        </section>

        <aside className="h-fit rounded-tarjeta border border-borde bg-superficie p-6 shadow-tarjeta">
          <h2 className="text-base font-semibold text-texto">Acceso</h2>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-texto-secundario uppercase">Rol</dt>
              <dd className="mt-0.5">{usuario?.rol_display ?? usuario?.rol ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-secundario uppercase">Local</dt>
              <dd className="mt-0.5">{local}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-secundario uppercase">Alcance</dt>
              <dd className="mt-0.5">
                <span className="rounded-full bg-marca-fondo px-2 py-0.5 text-[11px] font-semibold text-marca">
                  {alcance}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-secundario uppercase">Estado</dt>
              <dd className="mt-0.5">{usuario?.activo ? "Activo" : "Inactivo"}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {modalPassword && (
        <ModalCambiarPassword
          onGuardar={guardarPassword}
          onCerrar={() => setModalPassword(false)}
        />
      )}
    </>
  );
}
