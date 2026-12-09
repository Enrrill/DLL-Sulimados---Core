import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { obtenerPerfil } from "../../../services/auth";
import { limpiarSesion } from "../../../services/sesion";

/**
 * Envuelve las rutas que necesitan sesión. Sin sesión manda al login y
 * recuerda la página pedida para volver a ella después de ingresar.
 *
 * Al montar la aplicación vuelve a leer `/core/perfil/` para refrescar rol,
 * local y alcance. Si el token dejó de ser válido, limpia la sesión.
 */
export function RutaProtegida() {
  const access = useAuth((s) => s.access);
  const usuario = useAuth((s) => s.usuario);
  const location = useLocation();
  const [reintento, setReintento] = useState(0);
  const [verificando, setVerificando] = useState(true);
  const [errorPerfil, setErrorPerfil] = useState(null);

  useEffect(() => {
    if (!access) {
      // oxlint-disable-next-line react/set-state-in-effect -- sin sesión no hay perfil que cargar
      setVerificando(false);
      return undefined;
    }

    let vigente = true;
    // oxlint-disable-next-line react/set-state-in-effect -- refresco remoto del perfil al iniciar
    setVerificando(true);
    setErrorPerfil(null);

    obtenerPerfil()
      .then(() => {
        if (vigente) setErrorPerfil(null);
      })
      .catch((error) => {
        if (!vigente) return;
        const status = error.response?.status;
        if (status === 401 || status === 403) {
          limpiarSesion();
          return;
        }
        setErrorPerfil("No se pudo cargar tu perfil.");
      })
      .finally(() => {
        if (vigente) setVerificando(false);
      });

    return () => {
      vigente = false;
    };
  }, [access, reintento]);

  if (!access) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;

  if (!usuario && verificando) {
    return (
      <p className="flex min-h-full items-center justify-center gap-2.5 py-16 text-texto-secundario">
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-borde border-t-marca motion-reduce:[animation-duration:2s]"
        />
        Cargando sesión…
      </p>
    );
  }

  if (!usuario && errorPerfil) {
    return (
      <main className="flex min-h-full items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-tarjeta border border-borde bg-superficie px-6 py-8 text-center shadow-tarjeta">
          <p className="text-base font-semibold text-texto">{errorPerfil}</p>
          <p className="mt-1.5 text-sm text-texto-secundario">
            Revisa la conexión con el servidor o vuelve a iniciar sesión.
          </p>
          <button
            type="button"
            onClick={() => setReintento((n) => n + 1)}
            className="mt-5 inline-flex h-9 cursor-pointer items-center justify-center rounded-campo border border-borde-fuerte bg-superficie px-4 text-sm font-medium transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca"
          >
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  return <Outlet />;
}
