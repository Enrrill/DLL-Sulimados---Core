import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";
import { cargarPaginasCompletas } from "../../../services/paginacionApi";
import { limpiarParametros } from "../../../utils/consulta";
import { normalizarPagina, parametrosPagina } from "../../../utils/paginacion";

const RUTA = "/core/usuarios/";

export const ROLES_USUARIO = Object.freeze([
  { valor: "admin", etiqueta: "Administrador" },
  { valor: "gerente", etiqueta: "Gerente de local" },
  { valor: "operario", etiqueta: "Operario de producción" },
  { valor: "vendedor", etiqueta: "Vendedor / Cajero" },
]);

export function etiquetaRol(rol) {
  return ROLES_USUARIO.find((opcion) => opcion.valor === rol)?.etiqueta ?? rol ?? "—";
}

/** Lista paginada de usuarios con filtros del backend. */
export async function listarUsuarios({ page = 1, search = "", rol = "", activo = "", local = "" } = {}) {
  const params = limpiarParametros({
    search,
    rol,
    activo,
    local,
    ...parametrosPagina(page),
  });

  const { data } = await peticion(
    http.get(RUTA, { params }),
    "No se pudieron cargar los usuarios."
  );

  return normalizarPagina(data, page);
}

/** Todos los usuarios de una página lógica, útil para selectores. */
export async function listarTodosLosUsuarios({ activo = true } = {}) {
  return cargarPaginasCompletas((page) =>
    http
      .get(RUTA, { params: limpiarParametros({ activo, page, page_size: 100 }) })
      .then((respuesta) => respuesta.data)
  );
}

export async function crearUsuario(datos) {
  const { data } = await peticion(
    http.post(RUTA, datos),
    "No se pudo crear el usuario."
  );
  return data;
}

export async function actualizarUsuario(id, datos) {
  const { data } = await peticion(
    http.patch(`${RUTA}${id}/`, datos),
    "No se pudo actualizar el usuario."
  );
  return data;
}

export async function desactivarUsuario(id) {
  await peticion(
    http.delete(`${RUTA}${id}/`),
    "No se pudo desactivar el usuario."
  );
}

export async function activarUsuario(id) {
  const { data } = await peticion(
    http.post(`${RUTA}${id}/activar/`),
    "No se pudo reactivar el usuario."
  );
  return data;
}

export async function restablecerPassword(id, password) {
  const { data } = await peticion(
    http.post(`${RUTA}${id}/restablecer-password/`, { password }),
    "No se pudo restablecer la contraseña."
  );
  return data;
}
